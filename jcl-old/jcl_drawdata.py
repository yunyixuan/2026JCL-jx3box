# -*- coding；utf-8 -*-
import csv
import time
import jcl_drawplotly
import os

fb_npclist = []
exclude_npc = ['狼牙精锐士兵', '灵虫']
Kungfu_to_color = {
    '10000': ["#ffffff", '#江湖'],

    '10002': ["#ffb45f", '#洗髓经'],
    '10003': ["#ffb45f", '#易筋经'],
    '100069': ["#ffb45f", '#洗髓经·悟'],
    '100053': ["#ffb45f", '#易筋经·悟'],

    '10028': ["#c598ff", '#离经易道'],
    '10021': ["#c598ff", '#花间游'],
    '100411': ["#c598ff", '#离经易道·悟'],
    '100408': ["#c598ff", '#花间游·悟'],

    '10026': ["#ff7053", '#傲血战意'],
    '10062': ["#ff7053", '#铁牢律'],
    '100406': ["#ff7053", '#傲血战意·悟'],
    '100407': ["#ff7053", '#铁牢律·悟'],

    '10014': ["#16d8d8", '#紫霞功'],
    '10015': ["#16d8d8", '#太虚剑意'],
    '100398': ["#16d8d8", '#紫霞功·悟'],
    '100389': ["#16d8d8", '#太虚剑意·悟'],

    '10080': ["#ff81af", '#云裳心经'],
    '10081': ["#ff81af", '#冰心诀'],
    '100409': ["#ff81af", '#云裳心经·悟'],
    '100410': ["#ff81af", '#冰心诀·悟'],

    '10176': ["#2A70BF", '#补天诀'],
    '10175': ["#2A70BF", '#毒经'],  # 3794ff 原色
    '100655': ["#2A70BF", '#补天诀·悟'],
    '100654': ["#2A70BF", '#毒经·悟'],  # 3794ff 原色

    '10225': ["#7ab636", '#天罗诡道'],
    '10224': ["#7ab636", '#惊羽诀'],
    '101734': ["#7ab636", '#天罗诡道·悟'],
    '101716': ["#7ab636", '#惊羽诀·悟'],

    '10145': ["#D6D410", '#山居剑意'],
    '10144': ["#D6D410", '#山居剑意'],  # 应该为问水诀，但是为了统一输出心法改成山居剑意 #d7f95d 原色太亮 改暗了D6D410
    '100726': ["#D6D410", '#山居剑意·悟'],
    '100725': ["#D6D410", '#山居剑意·悟'],

    '10243': ["#f0465f", '#明尊琉璃体'],
    '10242': ["#f0465f", '#焚影圣诀'],
    '100631': ["#f0465f", '#明尊琉璃体·悟'],
    '100618': ["#f0465f", '#焚影圣诀·悟'],

    '10448': ["#64fab4", '#相知'],
    '10447': ["#64fab4", '#莫问'],
    '101125': ["#64fab4", '#相知·悟'],
    '101124': ["#64fab4", '#莫问·悟'],

    '10268': ["#cd863f", '#笑尘诀'],
    '100651': ["#cd863f", '#笑尘诀·悟'],

    '10615': ["#a753fb", '#太玄经'],
    '101450': ["#a753fb", '#太玄经·悟'],

    '10585': ["#a10922", '#隐龙诀'],
    '101173': ["#a10922", '#隐龙诀·悟'],

    '10533': ["#abe4fa", '#凌海诀'],
    '101090': ["#abe4fa", '#凌海诀·悟'],

    '10464': ["#6a6bbd", '#北傲诀'],
    '100994': ["#6a6bbd", '#北傲诀·悟'],

    '10389': ["#b33c00", '#铁骨衣'],
    '10390': ["#b33c00", '#分山劲'],
    '101025': ["#b33c00", '#铁骨衣·悟'],
    '101024': ["#b33c00", '#分山劲·悟'],

    '10626': ["#0F968B", '#灵素'],
    '10627': ["#0F968B", '#无方'],
    '101374': ["#0F968B", '#灵素·悟'],
    '101355': ["#0F968B", '#无方·悟'],

    '10698': ["#6BB7F2", '#孤锋诀'],
    '101375': ["#6BB7F2", '#孤锋诀·悟'],

    '10756': ["#987820", '#山海心诀'],
    '101740': ["#987820", '#山海心诀·悟'],

    '10786': ["#85d4f2", '#周天功'],
    '102278': ["#85d4f2", '#周天功·悟'],

    '10821': ["#1f41f2", '#无相楼'],
    '102393': ["#1f41f2", '#无相楼·悟'],

    # '0': ["#ffffff", "#江湖"],
    # '1': ["#ffffff", "#江湖"]
}

healer_color = {
    '#云裳心经': '#FFC1D8',
    '#离经易道': '#E2CBFF',
    '#补天诀': '#BFD7F2',
    '#相知': '#B1F9D7',
    '#灵素': '#A9E0DB',
}


def formatskilllog(longstr, type_):
    event_list = longstr.split('.')
    tmp_dict = {}
    total_num = 0
    for event in event_list:
        if event:
            desc, num = event.split(':')
            if '总伤害' in desc: continue  # 只统计有效伤害
            if type_ == 1:  # 将招架排除
                if desc != '招架':
                    tmp_dict[desc] = int(num)
                    total_num += int(num)
            elif type_ == 2:  # 将总治疗排除
                if desc != '总治疗':
                    tmp_dict[desc] = int(num)
                    total_num += int(num)
            elif type_ == 3:  # 将有效治疗排除
                if desc != '有效治疗':
                    tmp_dict[desc] = int(num)
                    total_num += int(num)
            else:
                tmp_dict[desc] = int(num)
                total_num += int(num)
    return tmp_dict, total_num


def adddict(tardict, addkey, addvalue):
    """
    将对应key加到目标字典中，若不存在key则创建，存在则直接 +value
    """
    if addkey not in tardict.keys():
        tardict[addkey] = addvalue
    else:
        tardict[addkey] += addvalue


def adddict_tar(tardict, addkey, addvalue):
    """
    将对应key加到目标字典中，若不存在key则创建，存在则直接 +value
    特殊用于addkey需要分为列表的可能
    """
    if '|' in addkey:
        newtarlist = addkey.split('|')
    else:
        newtarlist = [addkey]
    for tar in newtarlist:
        if tar not in tardict.keys():
            tardict[tar] = addvalue
        else:
            tardict[tar] += addvalue


def addskilldict(tardict, skillstr, num, resulttype, buffcontainer: dict, skill_mod):
    if skillstr not in tardict.keys():
        tardict[skillstr] = {
            '总次数': 1,
            '伤害': num,
            '会心次数': 1 if resulttype == '会心' else 0,
            'buff覆盖次数': {}
        }
        if resulttype == '会心':
            tardict[skillstr]['会心最小值'] = num
            tardict[skillstr]['会心最大值'] = num
            tardict[skillstr]['最小值'] = 0
            tardict[skillstr]['最大值'] = 0
        else:
            tardict[skillstr]['会心最小值'] = 0
            tardict[skillstr]['会心最大值'] = 0
            tardict[skillstr]['最小值'] = num
            tardict[skillstr]['最大值'] = num
    else:
        tardict[skillstr]['总次数'] += 1
        tardict[skillstr]['伤害'] += num
        tardict[skillstr]['会心次数'] += 1 if resulttype == '会心' else 0
        if resulttype == '会心':
            tardict[skillstr]['会心最小值'] = min(tardict[skillstr]['会心最小值'], num) if tardict[skillstr][
                                                                                               '会心最小值'] != 0 else num
            tardict[skillstr]['会心最大值'] = max(tardict[skillstr]['会心最大值'], num)
        else:
            tardict[skillstr]['最小值'] = min(tardict[skillstr]['最小值'], num) if tardict[skillstr][
                                                                                       '最小值'] != 0 else num
            tardict[skillstr]['最大值'] = max(tardict[skillstr]['最大值'], num)
    # 这里是根据buff计数
    if len(buffcontainer) != 0 and 'skill' in skill_mod:  # buff类的技能不统计覆盖率
        for k in buffcontainer.keys():
            # 当存在用于统计的buff时，初始化
            if k not in tardict[skillstr]['buff覆盖次数'].keys():
                tardict[skillstr]['buff覆盖次数'][k] = 1
            else:
                # 不然就直接+1
                tardict[skillstr]['buff覆盖次数'][k] += 1


class drawdata:

    def __init__(self, path_, namelist_, out_encoding, draw_tarlist, special_bossmark=(0,0,0)):
        self.all_name_dict = {}
        self.npc_dict = {}
        self.master_dict = {}
        self.path = ''
        self.draw_namelist = []
        self.all_info = {}
        self.__rescsvf = ''
        self.__rescsvt = ''
        self.healincludeNPC = True  # 玩家的独立统计中治疗统计是否包含对npc的治疗
        self.buffcontentselectmod = True
        self.buffcontentselect = []
        self.path = path_
        self.__encoding = out_encoding
        self.bossevent = {}
        self.bossrecord = {}
        bossname = self.getbossname()
        if bossname and bossname not in exclude_npc:
            fb_npclist.append(bossname)
        self.all_name_dict, _, self.npc_dict, self.master_dict = namelist_
        for k, v in self.all_name_dict.items():
            if len(k) != 10:
                self.draw_namelist.append(k)
            else:
                realname = v.split('#')[0]
                if k in draw_tarlist and realname in fb_npclist:
                    self.draw_namelist.append(k)
        print('当前绘图目标数：', len(self.draw_namelist))
        for nameid in self.draw_namelist:
            self.all_info[nameid] = {
                '名字': str(self.all_name_dict[nameid]),
                '伤害': 0,
                '伤害line': {},  # time:num dict
                '伤害描述line': {},  # time:numstr dict
                '总治疗': 0,
                '总治疗line': {},  # time:num dict
                '总治疗描述line': {},  # time:numstr dict
                '有效治疗': 0,
                '有效治疗line': {},  # time:num dict
                '有效治疗描述line': {},  # time:numstr dict
                '受到有效治疗': 0,
                '受到有效治疗line': {},  # time:num dict
                '受到有效治疗描述line': {},  # time:numstr dict
                '受到总伤害': 0,
                '受到总伤害line': {},  # time:num dict
                '受到总伤害描述line': {},  # time:numstr dict
                '获取buff': {},  # time:str dict
                '重伤': {},  # time:num dict
                '伤害目标': {},  # id:num dict
                '治疗目标': {},  # id:num dict
                '伤害技能': {},  # id:num dict
                '治疗技能': {},  # id:num dict
                '技能序列': {},  # num:str dict
                'buffcontent': {},  # time:bufflist dict
                '__norecordBuffcontent': {},  # time:bufflist dict
                '__target_nowbuffcontent': {}  # 用于判断某个buff的技能覆盖率
            }
        self.all_info['总计'] = {
            '名字': '总计',
            '总伤害': 0,  # 所有玩家造成的伤害
            '总伤害line': {},  # time:allplayerdamage  每秒所有玩家造成的
            '总伤害dict': {},  # time:playerdamagedict
            '有效治疗': 0,
            '有效治疗line': {},
            '有效治疗dict': {},
            '受到有效治疗': 0,
            '受到总伤害': 0,
            '受到总伤害line': {},  # time:num dict
            '受到总伤害描述line': {},  # time:numstr dict
            '战斗时间': '0',
            '最终时间': '0',
            '战斗开始时间': '0',
            '实际战斗时间':0
        }
        self.read_resCSV()
        self.special_boss = special_bossmark[0]
        self.special_event = special_bossmark[1]
        self.special_str = special_bossmark[2]

    def read_resCSV(self):
        self.__rescsvt = open(self.path, 'r', encoding=self.__encoding)
        self.__rescsvf = csv.DictReader(self.__rescsvt)

    def close_resCSV(self):
        if self.__rescsvt:
            self.__rescsvt.close()

    def getalltargetdata(self):
        if self.special_boss:
            star_flag = False
        else:
            star_flag = True
        for count in self.__rescsvf:
            # 初始化实际战斗开始时间
            if self.all_info['总计']['战斗开始时间'] == '-999':
                self.all_info['总计']['战斗开始时间'] = count['时间秒']
            if count['事件'] == self.special_event:
                if count['触发者'] == self.special_str:
                    star_flag = True
                    self.all_info['总计']['战斗开始时间'] = count['时间秒']
            if star_flag:
                self.iterrow(count)
        self.all_info['总计']['实际战斗时间'] = int(self.all_info['总计']['最终时间']) - int(self.all_info['总计']['战斗开始时间'])

    def iterrow(self, count):
        # 以下是事件记录  只有是npc触发的技能 或 没有触发者的事件才可以记录  boss技能轴
        if len(count['触发者id']) == 10 or count['触发者id'] == '':
            self.record_bossline(count)
        # 以下是总数值整理
        if count['时间秒'] not in self.all_info['总计']['总伤害line'].keys():
            self.all_info['总计']['总伤害line'][count['时间秒']] = 0
            self.all_info['总计']['有效治疗line'][count['时间秒']] = 0
            self.all_info['总计']['受到总伤害line'][count['时间秒']] = 0
            self.all_info['总计']['受到总伤害描述line'][count['时间秒']] = {}
        self.all_info['总计']['最终时间'] = count['时间秒']
        # 这里记录总数值伤害治疗 玩家→目标
        if count['事件'] == 'skill':
            if len(count['触发者id']) != 10 or count['触发者id'] in self.master_dict.keys():
                if count['触发者id'] in self.master_dict.keys() and len(count['触发者id']) == 10:
                    realname = self.master_dict[count['触发者id']]
                else:
                    realname = count['触发者id']
                _, skill_type = count['skilltype'].split('.')
                # 有效伤害   伤害吸收  反弹
                if '1' in skill_type or '3' in skill_type or '7' in skill_type:
                    if count['触发者id'] != count['目标id']:  # 将玩家对自己的伤害排除
                        _, num = formatskilllog(count['skilllog'], 1)
                        self.all_info['总计']['总伤害'] += num
                        self.all_info['总计']['总伤害line'][count['时间秒']] += num
                        adddict(self.all_info['总计']['总伤害dict'], realname, num)
                        # 当技能信息有伤害数值的时候（包括玩家对boss 和boss对玩家） 同步战斗时间 用来计算最终战斗时长
                        self.all_info['总计']['战斗时间'] = count['时间秒']
                # 有效治疗 和 治疗吸收
                elif '2' in skill_type or '4' in skill_type:
                    if self.healincludeNPC or len(count['目标id']) != 10:
                        _, num = formatskilllog(count['skilllog'], 2)
                        self.all_info['总计']['有效治疗'] += num
                        self.all_info['总计']['有效治疗line'][count['时间秒']] += num
                        adddict(self.all_info['总计']['有效治疗dict'], realname, num)
        # 以下是所有目标分类整理
        for tarID in self.draw_namelist:
            # 这里是按照draw_namelist中的玩家id来判断（而不是按照事件的触发者id来判断），会将宠物归属于主人的id数据下
            # 当前时间的判断
            if count['时间秒'] not in self.all_info[tarID]['伤害line'].keys():
                # 创建这1秒的key
                self.all_info[tarID]['伤害描述line'][count['时间秒']] = {}  # 伤害数值描述表
                self.all_info[tarID]['伤害line'][count['时间秒']] = 0  # 伤害数值表
                self.all_info[tarID]['总治疗描述line'][count['时间秒']] = {}  # 治疗数值描述表
                self.all_info[tarID]['总治疗line'][count['时间秒']] = 0  # 治疗数值表
                self.all_info[tarID]['有效治疗描述line'][count['时间秒']] = {}  # 有效治疗数值描述表
                self.all_info[tarID]['有效治疗line'][count['时间秒']] = 0  # 有效治疗数值表
                self.all_info[tarID]['受到总伤害描述line'][count['时间秒']] = {}  # 受到伤害描述表
                self.all_info[tarID]['受到总伤害line'][count['时间秒']] = 0  # 受到伤害表
                self.all_info[tarID]['受到有效治疗描述line'][count['时间秒']] = {}  # 受到治疗描述表
                self.all_info[tarID]['受到有效治疗line'][count['时间秒']] = 0  # 受到治疗表
                self.all_info[tarID]['获取buff'][count['时间秒']] = {}
                self.all_info[tarID]['__norecordBuffcontent'][count['时间秒']] = {}
            # 因为目标id触发的相同事件合并，所以这里要将它们拆开
            if '|' in count['目标id']:
                targetplayerlist = count['目标id'].split('|')
            else:
                targetplayerlist = [count['目标id']]
            # target造成的伤害和治疗  这里包含了宠物
            if count['触发者id'] == tarID or self.petname(count['触发者id']) == tarID:
                if count['事件'] == 'skill':
                    if count['skilltype'] == 'buff.' or count['skilltype'] == 'skill.': continue  # 将所有最终数值为0的数据过滤掉
                    skill_mod, skill_type = count['skilltype'].split('.')
                    skillstr = str(skill_mod[0] if skill_mod[0] != 'p' else skill_mod[1]) + '%s.%s%s' % (
                        count['ID'], count['level'],
                        count['技能'].split('#')[0] if count['action'] in ['会心', '未会心'] else count['action'])
                    # 这里区分了治疗和伤害
                    # 有效伤害  注意，这里将伤害吸收算到了有效伤害中
                    if '1' in skill_type or '3' in skill_type or '7' in skill_type:  # 1有效伤害  3伤害吸收  7反弹
                        if count['触发者id'] in targetplayerlist: continue  # 将对自己的伤害过滤掉
                        _, num = formatskilllog(count['skilllog'], 1)
                        self.all_info[tarID]['伤害line'][count['时间秒']] += num  # 该玩家在这1秒的总伤害
                        self.all_info[tarID]['伤害'] += num  # 该玩家自己的总伤害
                        adddict(self.all_info[tarID]['伤害描述line'][count['时间秒']], skillstr,
                                num)  # 该玩家在这1秒的各种技能伤害描述
                        for tplayer in targetplayerlist:
                            adddict_tar(self.all_info[tarID]['伤害目标'], tplayer, num)  # 该玩家对某个目标的总伤害
                        addskilldict(self.all_info[tarID]['伤害技能'], skillstr, num, count['action'],
                                     self.all_info[tarID]['__target_nowbuffcontent'], skill_mod)  # 技能统计
                    # 有效治疗  注意，这里将治疗吸收和吸血都算到了有效治疗中
                    elif '2' in skill_type or '4' in skill_type or '8' in skill_type:  # 2有效治疗  4治疗吸收  8吸血
                        _, num = formatskilllog(count['skilllog'], 2)
                        for tplayer in targetplayerlist:
                            if self.healincludeNPC or len(tplayer) != 10:
                                self.all_info[tarID]['有效治疗line'][count['时间秒']] += num
                                self.all_info[tarID]['有效治疗'] += num
                                adddict(self.all_info[tarID]['有效治疗描述line'][count['时间秒']], skillstr, num)
                                adddict_tar(self.all_info[tarID]['治疗目标'], tplayer, num)
                                addskilldict(self.all_info[tarID]['治疗技能'], skillstr, num, count['action'],
                                             self.all_info[tarID]['__target_nowbuffcontent'], skill_mod)  # 技能统计
                    # 上面是总类型统计，下面是分类统计
                    # 5总治疗
                    if '5' in skill_type or '4' in skill_type or '8' in skill_type:
                        for tplayer in targetplayerlist:
                            if self.healincludeNPC or len(tplayer) != 10:
                                _, num = formatskilllog(count['skilllog'], 3)
                                self.all_info[tarID]['总治疗line'][count['时间秒']] += num
                                self.all_info[tarID]['总治疗'] += num
                                adddict(self.all_info[tarID]['总治疗描述line'][count['时间秒']], skillstr, num)
                    # 4治疗吸收单独
                    if '4' in skill_type:
                        skill_resdict, _ = formatskilllog(count['skilllog'], 0)
                        adddict(self.all_info[tarID]['伤害描述line'][count['时间秒']], '治疗吸收',
                                skill_resdict['治疗吸收'])
                    # 3伤害吸收单独
                    if '3' in skill_type:
                        skill_resdict, _ = formatskilllog(count['skilllog'], 0)
                        adddict(self.all_info[tarID]['伤害描述line'][count['时间秒']], '伤害吸收',
                                skill_resdict['伤害吸收'])
                    # J N 精神 耐力 打击单独记录 但是不加到总伤害数值中
                    if 'J' in skill_type or 'N' in skill_type:
                        skill_resdict, num = formatskilllog(count['skilllog'], 0)
                        adddict(self.all_info[tarID]['伤害描述line'][count['时间秒']], skillstr, num)
                if count['stack/cast'] == 'M':  # 将主要技能保存用于技能序列绘制
                    if count['毫秒'] in self.all_info[tarID]['技能序列'].keys():  # 可能存在同1毫秒内释放2个技能
                        if count['技能'] not in self.all_info[tarID]['技能序列'][count['毫秒']]:
                            # 如果这2个技能不一样  一样就忽略
                            self.all_info[tarID]['技能序列'][count['毫秒']].append(count['技能'])
                    else:
                        self.all_info[tarID]['技能序列'][count['毫秒']] = [count['技能']]
            for tplayer in targetplayerlist:
                #  target受到的伤害和治疗 buff统计、生命移除/增加 闪避 格挡 免疫 偏离   忽略宠物
                if tplayer == tarID:  # 这里是  别人→玩家
                    # buff统计   排除npc只统计玩家身上的
                    if count['事件'] == 'buff' and len(tplayer) != 10:
                        buffstr = '%s.%s' % (count['ID'], count['level'])  # 这个仅用于对配置里面的buff进行匹配
                        buffallstr = '%s%s' % (buffstr, count['技能'].split('#')[0])  # 这个加上了buff名称用于显示
                        if count['action'] == '获取':
                            if buffstr in self.buffcontentselect:  # 当触发指定buff时才对这个buff状态进行统计
                                # 以下是buff状态记录 包含首次获得 增多/减少
                                self.all_info[tarID]['__target_nowbuffcontent'][buffallstr] = count['stack/cast']
                        elif count['action'] == '消失':  # 层数减少不是消失，当消失说明buff全没了
                            if buffallstr in self.all_info[tarID]['__target_nowbuffcontent'].keys():  # 消失时移除当前列表中的这个key
                                del self.all_info[tarID]['__target_nowbuffcontent'][buffallstr]
                            else:  # 这里记录不在buff列表中缺触发了消失事件的buff
                                self.all_info[tarID]['__norecordBuffcontent'][count['时间秒']][buffallstr] = count[
                                    'stack/cast']
                    # skill
                    elif count['事件'] == 'skill':
                        if count['skilltype'] == 'buff.' or count['skilltype'] == 'skill.': continue  # 将所有最终数值为0的数据过滤掉
                        skill_resdict, num = formatskilllog(count['skilllog'], 1)
                        skill_mod, skill_type = count['skilltype'].split('.')
                        skillstr = str(skill_mod[0] if skill_mod[0] != 'p' else skill_mod[1]) + '%s.%s%s' % (
                            count['ID'], count['level'],
                            count['技能'].split('#')[0] if count['action'] in ['会心', '未会心'] else count['action'])
                        # 这里区分了治疗和伤害
                        # 受到伤害  这里将伤害吸收算进去了，所以数值表现不是实际伤害  为了与下面有效治疗匹配
                        if '1' in skill_type or '7' in skill_type or '3' in skill_type:  # 1有效伤害 3伤害吸收 7反弹
                            skill_resdict, num = formatskilllog(count['skilllog'], 3)
                            # 个人承伤统计
                            self.all_info[tarID]['受到总伤害line'][count['时间秒']] += num
                            self.all_info[tarID]['受到总伤害'] += num
                            adddict(self.all_info[tarID]['受到总伤害描述line'][count['时间秒']], skillstr, num)
                            # 总计 受到伤害
                            self.all_info['总计']['受到总伤害'] += num
                            self.all_info['总计']['受到总伤害line'][count['时间秒']] += num
                            adddict(self.all_info['总计']['受到总伤害描述line'][count['时间秒']], skillstr, num)
                        # 受到有效治疗  这里需要得到最终的治疗（因为部分机制包含需要奶爆的buff），所以要把治疗吸收加进去
                        elif '2' in skill_type or '4' in skill_type or '8' in skill_type:  # 2有效治疗  4治疗吸收  8吸血
                            _, num = formatskilllog(count['skilllog'], 2)
                            self.all_info[tarID]['受到有效治疗line'][count['时间秒']] += num
                            self.all_info[tarID]['受到有效治疗'] += num
                            if '8' in skill_type:  # 将触发吸血的技能名称强制都更改 吸血 ，否则会出现非常多个的描述
                                skillstr = '吸血'
                            adddict(self.all_info[tarID]['受到有效治疗描述line'][count['时间秒']], skillstr, num)
                        # 将治疗吸收单独加一段描述在受到治疗中
                        if '4' in skill_type:
                            adddict(self.all_info[tarID]['受到有效治疗描述line'][count['时间秒']], '治疗吸收',
                                    skill_resdict['治疗吸收'])
                        # 将伤害吸收单独加一段描述在受到伤害中  用于描述这1秒内吸收了之前伤害中的多少伤害
                        if '3' in skill_type:
                            adddict(self.all_info[tarID]['受到总伤害描述line'][count['时间秒']], '伤害吸收',
                                    skill_resdict['伤害吸收'])
                    # 这里将 闪避 格挡 免疫 偏离 事件都加到受到伤害描述中
                    elif count['事件'] == 'dodge' or count['事件'] == 'block' or count['事件'] == 'immune' or count[
                        '事件'] == 'miss':
                        skillstr = '%s.%s%s' % (count['action'], count['ID'], count['level'])
                        adddict(self.all_info[tarID]['受到总伤害描述line'][count['时间秒']], skillstr, 1)
                    # 将生命获取加到受到治疗中  将生命移除加到受到伤害中
                    elif count['事件'] == 'DeltaLife':
                        num = int(count['技能数值'])
                        if count['action'] == '生命获取':
                            self.all_info[tarID]['受到有效治疗line'][count['时间秒']] += num
                            self.all_info[tarID]['受到有效治疗'] += num
                            adddict(self.all_info[tarID]['受到有效治疗描述line'][count['时间秒']], '生命获取',
                                    num)
                        elif count['action'] == '生命移除':
                            # 个人 受到伤害
                            self.all_info[tarID]['受到总伤害line'][count['时间秒']] += num
                            self.all_info[tarID]['受到总伤害'] += num
                            adddict(self.all_info[tarID]['受到总伤害描述line'][count['时间秒']], '生命移除',
                                    num)
                            # 总计 受到伤害
                            self.all_info['总计']['受到总伤害'] += num
                            self.all_info['总计']['受到总伤害line'][count['时间秒']] += num
                            adddict(self.all_info['总计']['受到总伤害描述line'][count['时间秒']], '生命移除', num)
                    elif count['事件'] == 'death':  # 我就赌了1个人在1秒内不可能死2次
                        self.all_info[tarID]['重伤'][count['时间秒']] = count['触发者']

    def petname(self, nameid):
        if nameid in self.master_dict.keys():
            return self.master_dict[nameid]
        else:
            return '0'

    def show_all_infolen(self):
        for tarid, info in self.all_info.items():
            print('-' * 30)
            print(tarid, info['名字'])
            for subname, subdict in info.items():
                if tarid == '总计':
                    print('"%s": ' % subname, subdict)
                    if isinstance(subdict, dict):
                        for nameid, num in subdict.items():
                            print(self.all_name_dict[nameid], num)
                elif subname == '伤害目标' or subname == '治疗目标':
                    print('"%s": ' % subname, subdict)
                elif isinstance(subdict, dict):
                    print('"%s": len→' % subname, len(subdict.keys()))
                else:
                    print('"%s": ' % subname, subdict)

    def record_bossline(self, count):
        if count['时间秒'] not in self.bossrecord.keys():
            self.bossrecord[count['时间秒']] = []
        if count['事件'] in ['skill', 'buff', 'cast_s', 'cast_end']:
            if count['事件'] == 'buff':
                longstr = '%s_%s-%s.%s' % (count['事件'], count['action'], count['ID'], count['level'])
            else:
                longstr = '%s-%s.%s' % (count['事件'], count['ID'], count['level'])
        elif count['事件'] in ['npc_in', 'npc_out', 'doodad_in', 'doodad_out']:
            longstr = '%s-%s' % (count['事件'], count['ID'])
        else:
            longstr = '%s-%s' % (count['事件'], count['触发者'])
        if longstr in self.bossevent.keys():  # 精确匹配
            if self.bossevent[longstr][0] not in self.bossrecord[count['时间秒']]:
                self.bossrecord[count['时间秒']].append(self.bossevent[longstr][0])
        elif count['事件'] in ['skill', 'buff', 'cast_s', 'cast_end']:
            # 将level，替换成0再匹配一次
            # 配置文件不写等级或为0时，默认匹配所有等级
            longstr = longstr[:-1] + '0'
            if longstr in self.bossevent.keys():
                if self.bossevent[longstr][0] not in self.bossrecord[count['时间秒']]:
                    self.bossrecord[count['时间秒']].append(self.bossevent[longstr][0])

    def getbossname(self):
        longstr = self.path.split('-')[-1]
        if len(longstr) >= 14:
            name = longstr[:-14]
        else:
            name = ''
        return name


def outcolor(longnamestr, type_c=0):
    if type_c == 0:
        for kungfuinfo in Kungfu_to_color.values():
            if kungfuinfo[1] in longnamestr:
                return kungfuinfo[0]
    elif type_c == 1:
        for c in healer_color.keys():
            if c in longnamestr:
                return healer_color[c]
    return '#575757'


def numtochange(datadict, timerange=0):
    """
    将datadict.values中的数据根据指定timerange处理
    注意战斗时间是按照datadict.keys来计算的
    若战斗时间中存在跳过的情况，那么需要额外处理（仅有当timerange不等于0时需要处理）
    """
    allnum = 0
    new_datalist = []
    if timerange == 0:
        first_time = -999
        real_time = 0
        for t, d in datadict.items():
            allnum += int(d)
            # 找到实际的战斗时间 同时时间可能不是从0开始
            if first_time == -999:
                first_time = int(t)
            real_time = int(t) - first_time
            if t[0] == '-':
                new_datalist.append(0)
            elif t == '0':
                new_datalist.append(int(allnum))
            elif real_time == 0:
                new_datalist.append(int(allnum))
            else:
                new_datalist.append(int(allnum / real_time))
        return new_datalist
    else:
        timerangelist = []
        last_time = -1000
        for t, d in datadict.items():
            d = int(d)
            t = int(t)
            allnum = 0
            # 这里如果上一次的时间和这一次的时间相差大于1，那么说明中间有时间被跳过了
            if last_time != -1000 and abs(t - last_time) > 1:
                skiprange = abs(t - last_time) - 1
                if skiprange >= timerange:
                    # 当跳过的时间数大于等于timerange时，直接将之前记录的timerange秒内伤害清空
                    timerangelist.clear()
                else:
                    # 否则就按照跳过的数次加0
                    for i in range(skiprange):
                        timerangelist.append(0)
                        if len(timerangelist) > timerange:
                            del timerangelist[0]
            timerangelist.append(d)
            if len(timerangelist) > timerange:
                del timerangelist[0]
            for i in timerangelist:
                allnum += i  # 将长度为timerange的列表中的值加起来
            last_time = t
            new_datalist.append(int(allnum / timerange))  # 在与timerange相除得到在timerange秒内的平均数值
        return new_datalist


def numlisttochange(numlist, num):
    """
    将列表中的数字 除以num
    """
    new_list = []
    for c in range(len(numlist)):
        new_list.append(int(numlist[c] / num))
    return new_list


def mergelist(list1, list2):
    if len(list1) == len(list2):
        for c in range(len(list1)):
            list1[c] = list1[c] + list2[c]
        return list1
    else:
        print('两个列表长度不同，不能合并')
        return list1


def is0data(list1):
    """
    用于判断list中数值是否全为0，如果是则True
    """
    for d in list1:
        if d != 0:
            return False
    return True


def getbosskill(datatarget):
    """
    读取boss技能配置文件 生成一个字典 event[触发条件] = （描述，限制重复触发间隔 秒）
    """
    # with open('bossskill.csv', 'r') as f:
    #     allrow = csv.DictReader(f)
    #     for row in allrow:
    #         if row['id']:
    #             if row['事件'] in datatarget.bossevent.keys():
    #                 datatarget.bossevent[row['事件']][row['id']] = row['描述']
    # test = {}
    with open('bossskill.csv', 'r', encoding='gbk') as f:
        allrow = csv.DictReader(f)
        for row in allrow:
            if not row['id']: continue
            if row['事件'] in ['cast_s', 'buff_获取', 'buff_消失', 'skill', 'skill_end']:
                if row['level']:
                    tmp = '%s-%s.%s' % (row['事件'], row['id'], row['level'])
                else:
                    tmp = '%s-%s.0' % (row['事件'], row['id'])
            else:
                tmp = '%s-%s' % (row['事件'], row['id'])
            if tmp not in datatarget.bossevent.keys():
                datatarget.bossevent[tmp] = (row['描述'], int(row['lenth']) if row['lenth'] else 0)


def getchartdataconfig():
    """
    读取boss技能配置文件 生成一个字典 event[触发条件] = （描述，限制重复触发间隔 秒）
    """
    # 这里是默认值
    line_exclude = ["名动四方#1497", "满堂势#908", "攻击#13", "宫#13"]
    line_hide = ["灵蛊#2777", "灵蛇引#2759", "蛊虫献祭#2762", "献祭毒爆#13",
                 "沾衣未妨#15408",
                 "千枝绽蕊#15417", "银光照雪#15400", "逐云寒蕊#15421",
                 "暗尘弥散#3785",
                 "金乌见坠#19607",
                 "紫气东来#2933", "三才化生#615", "凭虚御风#621", "镇山河#1453",
                 "血怒#6351", "寒啸千军#7514",
                 "上元点鬟#913", "余寒映日#7497", "繁音急节#1502",
                 "飞星遁影#3192", "心无旁骛#3222", "遁影#3192",
                 "梅花三弄#7059", "高山流水#7080",
                 "星楼月影#1520",
                 "慈悲愿#4174", "极乐引#4179",
                 ]
    line_small = ["幻击#2785", "疏影横斜#7066", "上元点鬟#913", "翔鸾舞柳#897"]
    line_special = ["蛊虫献祭#2762", "沾衣未妨#15408", "暗尘弥散#3785", "金乌见坠#19607", "紫气东来#2933",
                    "千枝绽蕊#15417", "血怒#6351",
                    "余寒映日#7497", "心无旁骛#3222", "高山流水#7080", "慈悲愿#4174", "极乐引#4179"]
    if os.path.exists('chartconfig.csv'):
        chartconfig = []
        with open('chartconfig.csv', 'r', encoding='gbk') as f:
            allrow = csv.DictReader(f)
            for row in allrow:
                for fkey in ['buff.id', 'texclude', 'thidename', 'tsmall', 'tspecial']:
                    if row[fkey]:
                        if fkey == 'buff.id':
                            if row[fkey] not in chartconfig:
                                chartconfig.append(row[fkey])
                        elif fkey == 'texclude':
                            if row[fkey] not in line_exclude:
                                line_exclude.append(row[fkey])
                        elif fkey == 'thidename':
                            if row[fkey] not in line_hide:
                                line_hide.append(row[fkey])
                        elif fkey == 'tsmall':
                            if row[fkey] not in line_small:
                                line_small.append(row[fkey])
                        elif fkey == 'tspecial':
                            if row[fkey] not in line_special:
                                line_special.append(row[fkey])
        # print(chartconfig, line_exclude, line_hide, line_small, line_special)
        return chartconfig, line_exclude, line_hide, line_small, line_special
    else:
        print('chartconfig.csv不存在，所以只能载入默认值')
        return ['10031.1', '8504.1', '6360.115', '6360.116', '6360.114', '20938.1', '20854.1',
                '10208.1',  # 弘法
                '2557.2',  # 蛊殇 2件套
                '24742.1',  # 鼎
                '4246.1',  # 朝圣言
                '23107.1',  # 号令三军
                '23543.1'  # 庄周梦
                ], line_exclude, line_hide, line_small, line_special


def listto0(targetdict: list):
    newlist = []
    for i in targetdict:
        if i == {}:
            newlist.append('')
        else:
            newlist.append(i)
    return newlist


def isrepeat(singleskill, now_skilllist):
    if singleskill in now_skilllist:
        return True
    return False


def format_playerline(longdict: dict):
    new_dict = {}
    time_range = []
    remove_list = []
    remove_list2 = []
    tmpstr = ''
    for pt, now_skilllist in longdict.items():
        num_time = int(pt)
        for last_time in time_range:  # 先遍历时间表 把超出范围的移除
            if num_time - last_time > 500:  # 当这个技能超出时间
                remove_list.append(last_time)  # 加入移除列表
        if remove_list:
            for i in remove_list:
                time_range.remove(i)
                remove_list.clear()
        if time_range:  # 当time_range里面有东西的时候
            if (num_time - time_range[0]) <= 500:  # 500毫秒 0.5秒  只要处于 time_range 的时间内
                for single_skill in now_skilllist:  # 遍历当前技能
                    for last_time in time_range:  # 每个技能都重复的去 time_range 的这个时间列表中找
                        if isrepeat(single_skill, longdict[str(last_time)]):  # 当这个技能处于 time_range 中任意时间时
                            remove_list2.append(single_skill)
                            # now_skilllist.remove(single_skill)  # 在当前技能中移除他
                if remove_list2:
                    for i in remove_list2:
                        now_skilllist.remove(i)
                        remove_list2.clear()
                if len(now_skilllist) != 0:  # 说明没有重复
                    time_range.append(num_time)  # 加到time_range中
        else:  # 没东西那就往里面加
            time_range.append(num_time)  # 加到time_range中
        if now_skilllist:
            for i in now_skilllist:
                tmpstr += str(i) + ','
            new_dict[pt] = tmpstr[:-1]
            tmpstr = ''
    return new_dict


plotly_htmltext = '''<html>
<head><meta charset="utf-8" />style replace</head>
<body>leftsidebar<main class="content">


</main>js code</body>
</html>'''


def draw_process(path_, namelist_, out_encoding_, npclist_):
    s_t = time.time()
    # special_bossmark = ['池清川', 'say', '有些本事！那这招又如何?']
    p = drawdata(path_, namelist_, out_encoding_, npclist_)
    try:
        getbosskill(p)
    except Exception as tmp:
        print(tmp)
        print('bossskill.csv读取失败')
    p.buffcontentselect, timeline_excludes, timeline_hidename, timeline_small, timeline_special = getchartdataconfig()
    p.getalltargetdata()
    out_htmlname = path_.replace('.csv', '.html')
    # 特殊统计  从特定时间位置开始绘图

    # 建立绘图数据的数据源
    datadraw = {}
    tonpcdamage = {}
    player_buffcoverage = {}  # player: (触发次数,总技能次数)   用于统计玩家buff的综合覆盖率  伤害用
    player_buffcoverage_healer = {}  # 治疗用
    # tmp_32 = 0
    for tarid, data in p.all_info.items():
        # 先将总计和npc的数据排除
        if tarid == '总计': continue
        if len(tarid) == 10: continue
        # print(data['名字'])
        # print(data['伤害目标'])
        # print(data['伤害技能'])
        # print(data['治疗技能'])
        # 统计对多目标造成的总伤害  用于计算承伤占比
        for tarname, num in data['伤害目标'].items():
            if tarname not in tonpcdamage.keys():
                tonpcdamage[tarname] = num
            else:
                tonpcdamage[tarname] += num
        player_buffcoverage[tarid] = {}
        for skillname, moredict in data['伤害技能'].items():
            if skillname[0] == 'b': continue  # 第一个字符是b的为buff类技能，buff的伤害次数就不要计算到统计里面
            for buffname, num in moredict['buff覆盖次数'].items():
                if buffname not in player_buffcoverage[tarid].keys():
                    player_buffcoverage[tarid][buffname] = [num, moredict['总次数']]
                else:
                    player_buffcoverage[tarid][buffname][0] += num
                    player_buffcoverage[tarid][buffname][1] += moredict['总次数']
        player_buffcoverage_healer[tarid] = {}
        for skillname, moredict in data['治疗技能'].items():
            if skillname[0] == 'b': continue  # 第一个字符是b的为buff类技能，buff的伤害次数就不要计算到统计里面
            for buffname, num in moredict['buff覆盖次数'].items():
                if buffname not in player_buffcoverage_healer[tarid].keys():
                    player_buffcoverage_healer[tarid][buffname] = [num, moredict['总次数']]
                else:
                    player_buffcoverage_healer[tarid][buffname][0] += num
                    player_buffcoverage_healer[tarid][buffname][1] += moredict['总次数']

        # if tmp_32 == 0:
        #     print(list(data['伤害line'].keys()))
        #     tmp_32 = 1
        datadraw[tarid] = {
            '伤害': {
                'x': list(data['伤害line'].keys()),
                'y': numtochange(data['伤害line']),
                'desc': list(data['伤害描述line'].values()),
                'name': data['名字'] + '-伤害',
                'color': outcolor(data['名字'])
            },
            '有效治疗': {
                'x': list(data['有效治疗line'].keys()),
                'y': list(data['有效治疗line'].values()),
                'desc': list(data['有效治疗描述line'].values()),
                'name': data['名字'] + '-有效治疗',
                'color': outcolor(data['名字'])
            },
            '总治疗': {
                'x': list(data['总治疗line'].keys()),
                'y': list(data['总治疗line'].values()),
                'desc': list(data['总治疗描述line'].values()),
                'name': data['名字'] + '-总治疗',
                'color': outcolor(data['名字'], 1)
            },
            '受到有效治疗': {
                'x': list(data['受到有效治疗line'].keys()),
                'y': list(data['受到有效治疗line'].values()),
                'desc': list(data['受到有效治疗描述line'].values()),
                'name': data['名字'] + '-受到有效治疗',
                'color': outcolor(data['名字'])
            },
            '受到总伤害': {
                'x': list(data['受到总伤害line'].keys()),
                'y': list(data['受到总伤害line'].values()),
                'desc': list(data['受到总伤害描述line'].values()),
                'name': data['名字'] + '-受到伤害',
                'color': outcolor(data['名字'])
            },
        }

    # 将描述list中的空字典转换为'' ，以使得最终plotly绘制时会忽略显示（否则还会把{}显示出来，很丑）
    for _, data in datadraw.items():
        for _, subdata in data.items():
            for desccount in range(len(subdata['desc'])):
                if subdata['desc'][desccount] == {}:
                    subdata['desc'][desccount] = ''

    # bossline处理
    # print(p.bossrecord)
    last_desc = []
    for t, desc in p.bossrecord.items():
        if len(desc) > 1:
            # 当描述列表中存在重复的描述时，将其过滤掉
            new_desc = []
            for s in desc:
                if s not in new_desc:
                    new_desc.append(s)
            p.bossrecord[t] = new_desc
        if last_desc and desc:
            # 当前一秒的描述列表中存在与现在时间相同的技能时，将现在时间内的那个描述去掉
            # 这里存在一种例外情况会导致bug：当2个相同技能在相邻的不连续时间内会导致误判，懒得写了先这样
            exclude_desc = []
            new_desc = []
            for s in last_desc:
                if s in desc:
                    exclude_desc.append(s)
            for s in desc:
                if s not in exclude_desc:
                    new_desc.append(s)
            p.bossrecord[t] = new_desc
        last_desc = desc
    # print(p.bossrecord)
    # 再将空内容全部排除
    bossskill = {}
    for t, desc in p.bossrecord.items():
        if len(desc) != 0:
            long_str = ''
            for s in desc:
                long_str += s + ','
            bossskill[t] = long_str[:-1]
    bossline = {
        'x': list(bossskill.keys()),
        'y': 0,
        'desc': list(bossskill.values()),
    }
    # print(list(bossskill.keys()))
    # print(list(bossskill.values()))
    # 伤害  第一个图
    # 根据条件选出需要排除的目标id（注意这里是先从原统计dict拿的数据）
    exclude_damage = []
    for tarid, data in p.all_info.items():
        if tarid == '总计': continue
        # if data['伤害'] < p.all_info['总计']['总伤害'] * 0.02:
        if data['伤害'] < 100000:
            exclude_damage.append(tarid)
    # 将需要输出对应绘图的目标id加到list中
    now_namelist = []
    for tarid in p.draw_namelist:
        if tarid not in exclude_damage:
            now_namelist.append(tarid)

    charts1 = jcl_drawplotly.plotlyresult()  # 创建一个plotly的绘图对象
    charts1.gettarlist(now_namelist)  # 绘图目标的列表，对应下面数据的key
    charts1.draw2dline(datadraw, '伤害')  # data 绘图数据传入以及数据类型选项 这个data可以多次累计使用（匹配gettarlist即可）
    charts1.plotlayout(chart_name='伤害统计（包含伤害吸收），按照累计总时间平均伤害显示',
                       yaxis_name='伤害')  # layout创建，部分显示内容
    charts1.layoutannotations(bossline)  # layout的annotations部分，注意必须先生成layout

    # 再将npc的承伤 和 总体dps加进去 承伤和总体dps不需要描述
    merge_mode = True
    datadraw_npc = {}
    npc_namelist = []
    for tarid, data in p.all_info.items():
        if len(tarid) == 10:  # 从npc受到伤害中拿到承伤
            if merge_mode:
                # 使得模板id为key来记录，相同模板id的数据合并到一起  多个同名npc的承伤合并显示
                if p.npc_dict[tarid] not in datadraw_npc.keys():
                    datadraw_npc[p.npc_dict[tarid]] = {
                        '统计伤害': {
                            'x': list(data['受到总伤害line'].keys()),
                            'y': list(data['受到总伤害line'].values()),
                            'desc': '',
                            'name': str(data['名字']) + '承伤',
                            'color': '#00FF12'
                        },
                    }
                    npc_namelist.append(p.npc_dict[tarid])
                else:
                    datadraw_npc[p.npc_dict[tarid]]['统计伤害']['y'] = mergelist(
                        datadraw_npc[p.npc_dict[tarid]]['统计伤害']['y'],
                        list(data['受到总伤害line'].values()))
            else:
                # 不合并时，则分开按照id来显示，如果npc过多会消耗非常多的时间 相同名称npc承伤分开显示
                datadraw_npc[tarid] = {
                    '统计伤害': {
                        'x': list(data['受到总伤害line'].keys()),
                        'y': list(data['受到总伤害line'].values()),
                        'desc': '',
                        'name': str(data['名字']) + '承伤',
                        'color': '#00FF12'
                    },
                }
                npc_namelist.append(tarid)
        elif tarid == '总计':  # 从总计中拿到全体dps
            datadraw_npc['总计'] = {
                '统计伤害': {
                    'x': list(data['总伤害line'].keys()),
                    'y': numtochange(data['总伤害line']),
                    'desc': '',
                    'name': '全团秒伤',
                    'color': outcolor(data['名字'])
                },
            }
            datadraw_npc['瞬时伤害'] = {
                '统计伤害': {
                    'x': list(data['总伤害line'].keys()),
                    'y': list(data['总伤害line'].values()),
                    'desc': '',
                    'name': '全团瞬时',
                    'color': '#557257'
                },
            }
            npc_namelist.append('总计')
            npc_namelist.append('瞬时伤害')
    # 将 总计伤害和npc承伤加到 第一个表格中
    charts1.gettarlist(npc_namelist)
    charts1.draw2dline(datadraw_npc, '统计伤害')

    # 第二个图
    time_interval = 5
    for tarid_, data_ in datadraw.items():
        data_['伤害']['y'] = numtochange(p.all_info[tarid_]['伤害line'], timerange=time_interval)
    # 伤害 timerange秒平均
    charts2 = jcl_drawplotly.plotlyresult()
    charts2.gettarlist(now_namelist)
    charts2.draw2dline(datadraw, '伤害')
    charts2.plotlayout(chart_name='伤害统计（包含伤害吸收），按照前%s秒内每秒伤害显示' % time_interval,
                       yaxis_name='伤害')
    charts2.layoutannotations(bossline)
    # 第三个图
    # 有效治疗
    exclude_heal = []
    for tarid, data in p.all_info.items():
        if tarid == '总计': continue
        if data['有效治疗'] < p.all_info['总计']['有效治疗'] * 0.05:  # 将有效治疗量少于总计5%的排除
            exclude_heal.append(tarid)
        elif len(tarid) == 10:  # 将npc排除
            exclude_heal.append(tarid)
    now_namelist = []
    for tarid in p.draw_namelist:
        if tarid not in exclude_heal:
            now_namelist.append(tarid)

    charts3 = jcl_drawplotly.plotlyresult()
    charts3.gettarlist(now_namelist)
    charts3.draw2dline(datadraw, '有效治疗')
    charts3.draw2dline(datadraw, '总治疗')

    # 这里吧总计的承伤放进去
    data = p.all_info['总计']
    cof = 3
    chengshang = {
        '总计': {
            '统计伤害': {
                'x': list(data['受到总伤害line'].keys()),
                'y': numlisttochange(list(data['受到总伤害line'].values()), cof),
                'desc': listto0(list(data['受到总伤害描述line'].values())),
                'name': '受到伤害(y轴缩放比/%s)' % cof,
                'color': '#311318'
            }
        }
    }
    charts3.gettarlist(['总计'])
    charts3.draw2dline(chengshang, '统计伤害')

    charts3.plotlayout(chart_name='有效治疗/总治疗（包含治疗吸收），按照1秒内治疗显示', yaxis_name='治疗')
    charts3.layoutannotations(bossline)
    # 第四个图
    # 受到伤害
    charts4_type = 'line'
    exclude_npc = []
    for tarid, data in p.all_info.items():
        if tarid == '总计': continue
        if len(tarid) == 10:  # 将npc排除
            exclude_npc.append(tarid)

    for tarid, data in datadraw.items():
        if tarid == '总计': continue
        if is0data(data['受到总伤害']['y']):  # 将没有受到任何伤害的玩家排除
            exclude_npc.append(tarid)

    now_namelist = []
    for tarid in p.draw_namelist:
        if tarid not in exclude_npc:
            now_namelist.append(tarid)

    charts4 = jcl_drawplotly.plotlyresult()
    charts4.gettarlist(now_namelist)
    if charts4_type == 'bar':
        charts4.draw2dbar(datadraw, '受到总伤害')
        charts4.plotlayout(chart_name='受到总伤害（包含反弹，生命移除，伤害吸收），按照1秒内显示', yaxis_name='受到伤害')
    else:
        charts4.draw2dline(datadraw, '受到总伤害')
        charts4.plotlayout(chart_name='受到总伤害（包含反弹，生命移除，伤害吸收），按照1秒内显示', yaxis_name='受到伤害')
        charts4.layoutannotations(bossline)

    # 第五个图
    # 受到治疗
    # exclude = []
    # for tarid, data in p.all_info.items():
    #     if tarid == '总计': continue
    #     if len(tarid) == 10:  # 将npc排除
    #         exclude.append(tarid)
    now_namelist = []
    for tarid in p.draw_namelist:
        if tarid not in exclude_npc:
            now_namelist.append(tarid)

    charts5 = jcl_drawplotly.plotlyresult()
    charts5.gettarlist(now_namelist)
    charts5.draw2dline(datadraw, '受到有效治疗')
    charts5.plotlayout(chart_name='受到有效治疗（包含治疗吸收），按照1秒内显示', yaxis_name='受到治疗')
    charts5.layoutannotations(bossline)

    # #  pie
    # #  这里和line的绘图设置不一样，line会按照目标namelist遍历创建，但是pie这里是一次性就创建好的，所以需要提前遍历创建好数据
    # nlist = []  # 先获取实际绘图目标id列表
    # for tarid in p.all_info['总计']['总伤害dict'].keys():
    #     if tarid not in exclude_damage:
    #         nlist.append(tarid)
    # desclist = []  # 描述列表
    # # for tarid in nlist:
    # #     longstr = ''
    # #     for skill_, desc_ in p.all_info[tarid]['伤害技能'].items():
    # #         longstr += '%s:%s<p>' % (skill_, desc_['伤害'])
    # #     desclist.append(longstr)
    # realnamelist = []  # name列表 也就是图标上显示的名称
    # for tarid in nlist:
    #     if tarid in p.all_name_dict.keys():
    #         realnamelist.append(p.all_name_dict[tarid])
    # realnamelist.append('其他')
    # colorlist = []  # 染色
    # for n in realnamelist:
    #     colorlist.append(outcolor(n))
    # # 这里为了显示完整的数据，所以要把筛选后剩下的值放到 '其他' 里面
    # realdata = []
    # remainingnum = 0
    # for tarid in nlist:
    #     if tarid in p.all_info['总计']['总伤害dict'].keys():
    #         realdata.append(p.all_info['总计']['总伤害dict'][tarid])
    #     else:
    #         remainingnum =+ p.all_info['总计']['总伤害dict'][tarid]
    # realdata.append(remainingnum)
    # new_piedata = {
    #     '总计伤害': {
    #         'x': realnamelist,  # 即名称
    #         'y': realdata,  # 数值
    #         'desc': desclist,  # 描述text
    #         'color': colorlist,
    #     },
    # }
    # print(realnamelist)
    # print(realdata)
    # charts6 = jcl_drawplotly.plotlyresult()
    # charts6.draw2dPie(new_piedata, '总计伤害')
    # charts6.plotlayout(chart_name='总伤害', yaxis_name='总伤害')

    allhtmls = plotly_htmltext.split('\n')[:3]
    stylecode = '''<style>
    p{
    font-size: 18px;
    }
    table{
    width:100%;
    border-collapse:collapse;
    font-size: 20px;
    }
    thead th{
    background-color:#333;
    color:#fff;
    padding:10px;
    text-align:left;
    }
    tbody td{
    border-right: 1px solid black;  
    border-top: none;  
    border-bottom: none;  
    border-left: none;  
    padding: 8px;  
    text-align: left;  
    }
    tbody tr:hover{
    background-color:#f5f5f5;
    }
    .tooltip {  
        position: relative;  
        display: inline-block;  
        cursor: pointer;  
    }  
      
    .tooltip .tooltiptext {  
        visibility: hidden;  
        width: 500px;  
        background-color: #555;  
        color: #fff;  
        text-align: center;  
        padding: 5px;  
        border-radius: 6px;  
        position: absolute;  
        z-index: 1;  
        bottom: 100%;  
        left: 50%;  
        margin-left: -60px; /* Use half of the width to center the tooltip */  
        opacity: 0;  
        transition: opacity 0.3s;  
    }  
    .tooltip:hover .tooltiptext {  
        visibility: visible;  
        opacity: 1;  
    }
    hr {  
    border: none;  
    height: 8px;  
    background-image: linear-gradient(to right, #fdeff2, #f6bfbc, #f5b1aa, #f2a0a1, #ee827c, #f5b1aa, #fdeff2);  
    } 
    
    .sidebar {  
    position: fixed; /* 固定导航栏的位置 */  
    top: 0; /* 导航栏顶部与视窗顶部对齐 */  
    left: 0; /* 导航栏左侧与视窗左侧对齐 */  
    bottom: 0; /* 导航栏底部与视窗底部对齐（可选，用于确保导航栏高度） */  
    width: 80px; /* 设置导航栏宽度 */  
    background-color: #f8f9fa; /* 设置背景色 */  
    overflow-y: auto; /* 如果内容太多，允许导航栏内部滚动 */  
    padding: 5px; /* 设置内边距 */  
    font-size:8px;
    white-space:nowrap; /* 不跨行 */ 
    }  
      
    .sidebar ul {  
        list-style-type: none;  
        padding: 0;  
        margin: 0;  
    }  
      
    .sidebar li {  
        margin-bottom: 10px;  
    }  
      
    .sidebar a {  
        text-decoration: none;  
        color: #333;  
        display: block; /* 让链接占据整行 */  
        padding: 5px; /* 设置链接内边距 */  
    }  
      
    .content {  
        margin-left: 70px; /* 为主要内容设置左边距，以留出导航栏的空间 */  
        padding: 20px; /* 设置内边距 */  
    }
    </style>
    '''
    jscode = '''<script>
    // 完全排除某个技能 这里格式按照技能名称#图标id   先这样
    //exclude
    // 隐藏某个技能的名字，用于避免很多无gcd技能同时出现导致看不清的问题
    //hide
    // 将某个技能图标缩小 一般用于宠物类   和specialskill冲突 都填时优先这个
    //pet
    // 将某个技能图标上移一半  用于无gcd的特殊类技能（比如爆发）
    //special
    // 用于屏蔽某个图标
    const hideicon = ["13","0"];
    //players
    //boss
    //playerlist
    
    // 时间轴配置
    let width_row = 30; // 一行倒计时代表的时间长度 秒
    let width_px = 1500; // 一行的像素长度
    // 开始点
    const starting_point_x = 50;
    const starting_point_y = 70;
    //总共的行数
    let row_interval = 95; // 行与行的间隔
    // 临时判断
    let last_str_x = 0;
    let last_str_y = 0;
    let last_str = '';
    let ispet = false;
    let ishide =false;
    let isspecial =false;
    let offset_y = 0;
    let last_isspecial = false;
    let last_ishide = false;
    let last_ispet = false;
    
    function tofenmiaodate(minnum){
        let fen = Math.floor(minnum / 60);
        let miao = minnum - fen*60;
        if (fen === 0){
            return `${miao}秒`
        }else{
            return `${fen}分${miao}秒`
        }
    }
    
    // 绘制文字和图片
    function draw_skill(context,tmp_x,tmp_y,tmp_text){
        ispet = petskill.includes(tmp_text);
        ishide = hidenameskill.includes(tmp_text);
        isspecial = specialskill.includes(tmp_text)
        let draw_text = tmp_text;
        let draw_icon = '';
        if (tmp_text.includes('#')){
            let longstr = tmp_text.split('#');
            draw_text = longstr[0];
            draw_icon = longstr[1];
        }
        context.font = '14px Microsoft YaHei';  // 先固定一个字体 方便计算文字长度
        if (draw_text.length > 3){ // 将所有3个字以上的技能只保留前后  不然太长了放不下
            draw_text = `${draw_text.charAt(0)}..${draw_text.charAt(draw_text.length - 1)}`;
        }
        if (last_str_y === tmp_y){ // 当上一个技能与这个技能处于同一行
            // console.log(tmp_x - last_str_x)
            if ((tmp_x - last_str_x) < 1.2){ // 如果完全重叠
                if(last_str === draw_text ){
                    last_str = draw_text; // 因为改了之后就没法获取上一个字符的内容，所以提前复制
                    draw_text = ''; // 显示的内容改成空
                }else{
                    if (!last_ishide && !last_ispet){
                        draw_text = ''; // 显示的内容改成空
                    }
                    if (!last_isspecial && !last_ispet){ // 避免与上一个上挪的图标冲突
                        offset_y = 10; // 然后图标往上挪点
                    }}
            }
        }
        const text_width = context.measureText(draw_text).width;
        let font_size = 13; // 2个字
        if (text_width >= 30){
            font_size = 12; // 不是2个字的就都缩小点
        }
    
        context.font = `${font_size}px Microsoft YaHei`;  
        // console.log(text_width) 获取文字长度后居中绘制
        if (!ispet && !ishide){ // 宠物类技能不显示名称
            context.fillText(draw_text, (tmp_x-text_width/2+1), tmp_y-10);  
        }
        last_isspecial = isspecial;
        last_ishide = ishide;
        last_ispet = ispet;
        // console.log(tmp_x,tmp_y,text_width,draw_text,font_size,ispet);
        last_str_x = tmp_x;
        last_str_y = tmp_y;
        if (draw_text != ''){
            last_str = draw_text;
        }
        // 文字的坐标竖线
        context.beginPath(); // 开始一个新的路径  
        context.moveTo(tmp_x-1, tmp_y); // 设置起点  
        context.lineTo(tmp_x-1, tmp_y-10); // 绘制到指定点  
        context.stroke(); // 绘制线条
    
        if (draw_icon != '' && !hideicon.includes(draw_icon)){
            // console.log(draw_icon)
            let img = new Image();
            img.src = `https://icon.jx3box.com/icon/${draw_icon}.png`; // 图片链接
            if (ispet == true){// 宠物类技能缩小格子
                let real_y = tmp_y-70
                img.onload = function() {
                    context.drawImage(img, tmp_x-15, real_y,img.width/3, img.height/3);
                };
            }else if (isspecial){//特殊技能 图片往上挪一点
                let real_y = tmp_y-70
                img.onload = function() {
                    context.drawImage(img, tmp_x-15, real_y,img.width/2, img.height/2);
                };
            }else{
                let real_y = tmp_y-57-offset_y
                img.onload = function() {
                    context.drawImage(img, tmp_x-15, real_y,img.width/1.5, img.height/1.5);
                };
            };
            offset_y = 0;
        };
    }
    
    // 绘制boss技能
    function draw_bossskill(context,tmp_x,tmp_y,draw_text){
        context.font = '14px Microsoft YaHei ';  // 先固定一个字体 方便计算文字长度
        context.fillStyle = '#821818';
        if (draw_text.length > 4){ // 将所有4个字以上的技能只保留前后  不然太长了放不下
            draw_text = `${draw_text.charAt(0)}..${draw_text.charAt(draw_text.length - 1)}`;
        }
        if (last_str_y === tmp_y){ // 当上一个技能与这个技能处于同一行
            // console.log(tmp_x - last_str_x)
            if ((tmp_x - last_str_x) < 3){ // 当上个技能与这个技能在3内
                if(last_str === draw_text){ // 并且内容一样的时候
                    last_str = draw_text; // 因为改.了之后就没法获取上一个字符的内容，所以提前复制
                    draw_text = '.'; // 显示的内容改成.
                }
            }
        }
        const text_width = context.measureText(draw_text).width;
        let font_size = 14; // 2个字
        if (text_width >= 30){
            font_size = 12; // 不是2个字的就都缩小点
        }
        context.font = `${font_size}px Microsoft YaHei`;  
        context.fillText(draw_text, (tmp_x-text_width/2+1), tmp_y+25);  
        last_str_x = tmp_x;
        last_str_y = tmp_y;
        if (draw_text != '.'){
            last_str = draw_text;
        }
        // 文字的坐标竖线
        context.strokeStyle = '#D96B6B'; // 红色  
        context.beginPath(); // 开始一个新的路径  
        context.moveTo(tmp_x-1, tmp_y); // 设置起点  
        context.lineTo(tmp_x-1, tmp_y+10); // 绘制到指定点  
        context.stroke(); // 绘制线条
    }
    
    
    function draw_line(player_num,canvas_id){
        let canvas_now = document.getElementById(canvas_id);  //myCanvas
        let context_p = canvas_now.getContext('2d');  
        context_p.fillStyle = 'black';
        context_p.textBaseline = 'bottom';
        context_p.lineWidth = 2; // 线条宽度  
        context_p.strokeStyle = '#E48585'; // 红色 
        context_p.font = `12px Microsoft YaHei`;  
        for (let now_row = 1; now_row <= all_row; now_row++) {  
            context_p.beginPath(); // 开始一个新的路径  
            context_p.moveTo(starting_point_x, starting_point_y + (row_interval*(now_row-1))); // 设置起点  
            context_p.lineTo(starting_point_x + width_px, starting_point_y + (row_interval*(now_row-1))); // 绘制到指定点  
            context_p.stroke(); // 绘制线条
            context_p.fillText(tofenmiaodate(width_row*(now_row-1)), starting_point_x-45, starting_point_y + (row_interval*(now_row-1))+4)
        } 
        Object.keys(player_num).forEach(function(key){
            const strtime = Number(key)/1000;
            const round = strtime / width_row;
            if (strtime > 0){
                const row = Math.floor(round);
                const real_x = width_px * (round - row);
                let longstrlist = player_num[key].split(',');
                longstrlist.forEach(function(value) {
                if (!excludeskill.includes(value)){
                    draw_skill(context_p,
                                starting_point_x + real_x,
                                starting_point_y + row_interval * row,
                                value);}
                                })
            }

        });
    
        Object.keys(boss).forEach(function(key) {
            const strtime = Number(key);
            const round = strtime / width_row;
            const row = Math.floor(round);
            const real_x = width_px * (round - row);
            draw_bossskill(context_p,
                            starting_point_x + real_x,
                            starting_point_y + row_interval * row,
                            boss[key]);
    
        });
    }
    
    document.body.addEventListener('click', function(event) {  
        if (event.target.classList.contains('playertable')) {  
            var targetId = event.target.getAttribute('data-id');  
            var table = document.getElementById(targetId);  
            table.style.display = table.style.display === 'none' ? 'block' : 'none';  
        }  
    });
    
    let num = 0
    playerlist.forEach(function(value){
        num += 1
        // console.log(value,"Canvas" + String(num));
        draw_line(value,"Canvas" + String(num));
    })

    </script>
    '''
    sidebar = """<nav class="sidebar">  
        <ul>  
            <li><a href="#chart1">伤害</a></li>  
            <li><a href="#chart3">治疗</a></li>  
            <li><a href="#chart4">受到伤害</a></li>  
            <li><a href="#chart5">受到治疗</a></li>
            more
        </ul>  
    </nav> 
    """
    allhtmls[1] = allhtmls[1].replace('style replace', stylecode)
    tmp_longstr = ''
    timelinestr = ''
    bosslinestr = str(bossskill)
    timeline_row = int(int(p.all_info["总计"]["最终时间"]) / 30) + 1
    playerlinedict = ''
    playeridtonum = {}
    playernum = 0
    for tarid, data in p.all_info.items():
        # 先将总计和npc的数据排除
        if tarid == '总计': continue
        if len(tarid) == 10: continue
        playernum += 1
        tmp_longstr += f'<li><a href="#{tarid}" style="font-size: 16px;">{data["名字"]}</a></li>\n'
        # print(data["技能序列"])
        # print(format_playerline(data["技能序列"]))
        timelinestr += f'const player{playernum} = {format_playerline(data["技能序列"])}\n'
        playerlinedict += f"player{playernum},"
        playeridtonum[tarid] = playernum
    sidebar = sidebar.replace('more', tmp_longstr)
    allhtmls[2] = allhtmls[2].replace('leftsidebar', sidebar)
    allhtmle = plotly_htmltext.split('\n')[4:]
    # timeline_excludes,timeline_hidename, timeline_small, timeline_special
    jscode = jscode.replace('//exclude', f'const excludeskill = {timeline_excludes};')
    jscode = jscode.replace('//hide', f'const hidenameskill = {timeline_hidename};')
    jscode = jscode.replace('//pet', f'const petskill = {timeline_small};')
    jscode = jscode.replace('//special', f'const specialskill = {timeline_special};')

    jscode = jscode.replace('//players', timelinestr)
    jscode = jscode.replace('//boss', f'const boss = {bosslinestr};')
    jscode = jscode.replace('//总共的行数', f'const all_row = {timeline_row};// 总共的行数')
    jscode = jscode.replace('//playerlist', f'const playerlist = [{playerlinedict[:-1]}]')
    allhtmle[-2] = allhtmle[-2].replace('js code', jscode)
    instructions = """技能数据及图标来源均为jx3box
    关于技能轴：
    boss技能的显示取决于bossskill.csv中填写的配置，如果没有就不会显示
    关于覆盖率：
    下文的覆盖率显示取决于chartconfig.csv中的buff.id列，只有正确填入其中的效果才会被统计；
    该覆盖率是以技能实际作用次数进行计算的，而不是以时间来计算的；
    请特别留意：jcl本身只是插件记录的事件log，并不代表实际游戏逻辑，所以在部分情况下统计会不正常，尤其是对于持续时间非常短的buff；
    玩家技能序列显示：
    这需要chartconfig.csv中texclude、thidename、tsmall、tspecial列的数据来进行美化；
    因为部分门派特性需要同时间按下非常多的技能，导致在技能序列显示的非常拥挤；
    以上效果就是用来将其区分开来的配置，其中填入的有效数据格式为（技能id#图标id）；
    texclude完全排除该技能
    thidename仅隐藏技能名称
    tsmall缩小图标并上移，不显示名称
    tspecial略微缩小图标并上移
    需要增加条件时可以更改该文件。（即使改文件中什么也没有，也会有一份默认数据被使用，默认数据不可被改变）
    如果你需要更准确的数据，请直接翻看输出的.csv数据表
    当出现部分情况下有技能不显示时，可能存在2种情况：
    ①没有被正确分类，因为目前对玩家母技能（即你按下的那个技能）的识别取决于一个游戏内置表的值，如果策划自己没有正确归类，那么这里也不会显示
    ②战斗事件记录的bug，目前已知在部分情况下无法记录其他玩家释放的母技能：天绝地灭、光明相、奶歌的疏影横斜等；（自己的有）"""

    with open(out_htmlname, 'w', encoding='utf-8') as f:
        allhtmls.append('<a name="chart1"></a>\n' + charts1.outdiv() + '\n')
        allhtmls.append(charts2.outdiv() + '\n')
        # allhtmls.append(charts6.outdiv())
        allhtmls.append('<a name="chart3"></a>\n' + charts3.outdiv() + '\n')
        allhtmls.append('<a name="chart4"></a>\n' + charts4.outdiv() + '\n')
        allhtmls.append('<a name="chart5"></a>\n' + charts5.outdiv() + '\n')
        f.writelines(allhtmls)
        f.write(f'<br>')
        instructions = instructions.split('\n')
        f.write(f'<div><details><summary>----  说明 ----</summary>')
        for row_ins in instructions:
            f.write(f'<p style="text-align: left;"><span style="color: #9933ff; font-size: 16px;">{row_ins}</span></p>')
        f.write(f'</details></div>')
        f.write(f'<br>')
        f.write(f'战斗时间：{p.all_info["总计"]["实际战斗时间"]}秒，总伤害：{p.all_info["总计"]["总伤害"]}')
        f.write(f'<br>')
        if p.all_info["总计"]["实际战斗时间"] == 0:
            p.all_info["总计"]["实际战斗时间"] = 1
        tmp = 0
        timeline_height = timeline_row * 95 + 75
        for tarid, data in p.all_info.items():
            # 先将总计和npc的数据排除
            if tarid == '总计': continue
            if len(tarid) == 10: continue
            f.write('<hr>')
            f.write(f'<p><a name="{tarid}"></a></p><br>\n')
            f.write('<p>' + data['名字'] + '</p>\n')
            if int(p.all_info["总计"]["实际战斗时间"]) > 1:
                f.write(
                    f'<div><details><summary>---- 点击 展开/折叠 技能时间轴 ----</summary>'
                    f'<canvas id="Canvas{playeridtonum[tarid]}" width="1600" height="{timeline_height}" '
                    f'style="border:1px solid #a03b3b;"></canvas></details></div>')
            if tarid not in exclude_damage and p.all_info["总计"]["总伤害"] != 0:
                f.write('<p>' + f'总伤害：{data["伤害"]}（{data["伤害"] / p.all_info["总计"]["总伤害"]:.4f}） '
                                f'dps：{data["伤害"] / int(p.all_info["总计"]["实际战斗时间"]):0.0f}' + '</p>\n')
                if len(data['伤害目标']) != 0:
                    for tar_, num_ in data['伤害目标'].items():
                        if len(str(num_)) < 4: continue  # 将小于1000的伤害排除
                        tmp_per = num_ / tonpcdamage.get(tar_)
                        if namelist_:
                            f.write('<p>' + f'{namelist_[0].get(tar_, tar_)}: {num_} ({tmp_per:.4f})' + '</p>\n')
                        else:
                            f.write('<p>' + f'{tar_}: {num_} ({tmp_per:.4f})' + '</p>\n')
                if len(data['重伤']) != 0:
                    f.write('<p>被重伤：' + f'{data["重伤"]}' + '</p>\n')
                sortdict1 = sorted(data['伤害技能'].items(), key=lambda item: item[1]['伤害'], reverse=True)
                all_coveragestr = '综合覆盖率:<br>'
                if tarid in player_buffcoverage.keys():
                    for buffname, numlist in player_buffcoverage[tarid].items():
                        all_coveragestr += f'{buffname}({numlist[0] / numlist[1]:.3f})<br>'
                tmp += 1
                f.write(
                    f'<div class="playertable" data-id="table{tmp}" style="background-color:#edd1d8;">点击折叠/展开表格（有效伤害统计，包含化解）</div>')
                f.write(f'<table id="table{tmp}" style="display: none;" bgcolor="#eebbcb">\n<tr>\n<th>技能</th><th'
                        f'>数值</th><th>总次数</th><th>会心数</th><th>会心最小</th><th>会心最大</th>'
                        f'<th>最小</th><th>最大</th>'
                        f'<th class="tooltip"> buff覆盖率 <span class="tooltiptext">{all_coveragestr}</span></th></tr>')
                for k, v in sortdict1:
                    buffratestr = ''
                    if len(v['buff覆盖次数']) != 0:
                        for b, c in v['buff覆盖次数'].items():
                            buffratestr += f" {b}({c / v['总次数']:.3f})<br>"
                    f.write(
                        f"<tr><td>{k}</td>"
                        f"<td>{v['伤害']}({v['伤害'] / data['伤害']:.3f})</td>"
                        f"<td>{v['总次数']}</td>"
                        f"<td>{v['会心次数']}({v['会心次数'] / v['总次数']:.2f})</td>"
                        f"<td>{v['会心最小值']}</td>"
                        f"<td>{v['会心最大值']}</td>"
                        f"<td>{v['最小值']}</td>"
                        f"<td>{v['最大值']}</td>"
                        f'<td class="tooltip">.....<span class="tooltiptext">{buffratestr}</span></td></tr>')
                f.write('</table>\n<br>')
            if tarid not in exclude_heal and p.all_info["总计"]["有效治疗"] != 0:
                f.write('<p>' + f'总治疗：{data["有效治疗"]}（{data["有效治疗"] / p.all_info["总计"]["有效治疗"]:.4f}） '
                                f'hps：{data["有效治疗"] / int(p.all_info["总计"]["实际战斗时间"]):0.0f}' + '</p>\n')
                f.write('<p>' + str(data['伤害目标']) + '</p>\n')
                sortdict2 = sorted(data['治疗技能'].items(), key=lambda item: item[1]['伤害'], reverse=True)
                all_coveragestr = '综合覆盖率:<br>'
                if tarid in player_buffcoverage_healer.keys():
                    for buffname, numlist in player_buffcoverage_healer[tarid].items():
                        all_coveragestr += f'{buffname}({numlist[0] / numlist[1]:.3f})<br>'
                tmp += 1
                f.write(
                    f'<div class="playertable" data-id="table{tmp}" style="background-color:#c0ebd7;">点击折叠/展开表格（有效治疗统计，包含治疗吸收）</div>')
                f.write(f'<table id="table{tmp}" style="display: none;" bgcolor="#bce672">\n<tr>\n<th>技能</th><th'
                        f'>数值</th><th>总次数</th><th>会心数</th><th>会心最小</th><th>会心最大</th><th>最小</th><th>最大</th>'
                        f'<th class="tooltip"> buff覆盖率 <span class="tooltiptext">{all_coveragestr}</span></th></tr>')
                for k, v in sortdict2:
                    buffratestr = ''
                    if len(v['buff覆盖次数']) != 0:
                        for b, c in v['buff覆盖次数'].items():
                            buffratestr += f" {b}({c / v['总次数']:.3f})<br>"
                    f.write(
                        f"<tr><td>{k}</td>"
                        f"<td>{v['伤害']}({v['伤害'] / data['有效治疗']:.3f})</td>"
                        f"<td>{v['总次数']}</td>"
                        f"<td>{v['会心次数']}({v['会心次数'] / v['总次数']:.2f})</td>"
                        f"<td>{v['会心最小值']}</td>"
                        f"<td>{v['会心最大值']}</td>"
                        f"<td>{v['最小值']}</td>"
                        f"<td>{v['最大值']}</td>"
                        f'<td class="tooltip">.....<span class="tooltiptext">{buffratestr}</span></td></tr>')
                f.write('</table>\n<br>')

        f.writelines(allhtmle)

    print('绘图用时：', time.time() - s_t)


if __name__ == "__main__":
    pass
