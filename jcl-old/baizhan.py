# -*- coding: utf-8 -*-
import jcl_dataquery as dataq
import jcl_subanalysis
import copy
import os
import csv


def read_jcl(path=''):
    if path:
        with open(path, 'r', encoding='gbk') as f:
            return f.readlines()
    else:
        print('没有地址')
        return ''


def get_starttime(file):
    # 依次返回 逻辑帧、秒、毫秒
    for row in file:  # 默认，按照第一个进入战斗事件来确定时间
        row_ = row.split("\t")
        if row_[4] == '9':  # 找战斗状态事件
            if "true" in row_[-1]:  # 如果是进入战斗那就返回这个时间为开始时间
                return row_[1]
        # 如果循环完都没有找到那还是返回战斗记录的第一个时间
    print('没有找到进入战斗的时间')
    return file[0].split("\t")[1]


def get_combattime(time_, start_time):
    fps = int(time_) - int(start_time)
    if fps < 0:
        format_time = "-%s.%s" % (int((-fps * 0.0625) / 60),
                                  (int(-fps) * 0.0625) % 60
                                  )
    else:
        format_time = "%s.%s" % (int((fps * 0.0625) / 60),
                                 (int(fps) * 0.0625) % 60
                                 )
    return format_time


def luatopydict2(long_str):
    new_list = []
    new_str = ''
    new_dict = {}
    for single_str in long_str:
        if single_str in ['\n', '\t', '"']: continue
        if single_str == '{':
            continue
        if single_str == "}":
            continue
        if single_str == ',':
            if '=' not in new_str:
                new_list.append(new_str)
                new_str = ''
            else:
                index_s, num = new_str.split('=')
                index_s = index_s.replace('[', '').replace(']', '')
                new_dict[index_s] = num
                new_str = ''
            continue
        new_str += single_str
    if '=' not in new_str:
        new_list.append(new_str)
    else:
        index_s, num = new_str.split('=')
        index_s = index_s.replace('[', '').replace(']', '')
        new_dict[index_s] = num
    if new_dict:
        new_list.append(new_dict)
    return new_list


def format_lua3(info):
    return luatopydict2(info)


def isbaizhan(strnum):
    if strnum in ['10651']:
        return True
    else:
        return False


def ispozhan(skillid):
    if skillid in ['29906']:
        return True
    else:
        return False


def ispet(petid, master_list):
    if petid in master_list.keys():
        if len(master_list[petid]) != 10:
            return True
        else:
            return False
    else:
        return False


def format_info_all(res_dict, all_info, all_name_list, master_list):
    global baizhan_exbufflist
    global baizhan_exskilllist
    res_temp = format_lua3(all_info)
    skill_temp = dataq.getskill(res_temp[4], res_temp[5])
    skill_name = skill_temp[0]
    if not skill_name:
        # 若技能没有名字 那么就用id
        skill_name = res_temp[4]
    skill_desc = skill_temp[1]
    num, damage_str, damage_type = jcl_subanalysis.getdamage(res_temp[-1])
    damage_type = jcl_subanalysis.out_skillorbuff[res_temp[3]] + damage_type
    caster, caster_id = jcl_subanalysis.out_name(res_temp[0], all_name_list), res_temp[0]
    target, _ = jcl_subanalysis.out_name(res_temp[1], all_name_list), res_temp[1]
    player = False
    if len(caster_id) != 10 and caster_id != 0:
        player = True
    elif ispet(caster_id, master_list):
        caster, caster_id = jcl_subanalysis.out_name(master_list[res_temp[0]], all_name_list), master_list[res_temp[0]]
        player = True
    if player:
        if caster not in res_dict.keys():
            res_dict[caster] = {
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
                '百战技能详情': {},
                '百战技能': {},
            }
        if isbaizhan(skill_temp[-1]) and skill_name:
            if skill_name not in res_dict[caster]['百战技能详情'].keys():
                if 'MONSTER' in skill_desc:
                    # 这里用技能描述来判断主技能
                    # [0, 0, 0, 0, '']
                    # 精打 耐打 精回 耐回 longstr
                    res_dict[caster]['百战技能详情'][skill_name] = [0, 0, 0, 0, '']
                    res_dict[caster]['百战技能'][skill_name] = res_temp[5]
                elif 'J' in damage_type or 'N' in damage_type:
                    # 这里是无法判断主技能的情况
                    # 这里的2个统计只判断携带的技能和重数，对于子技能是否是伤害还是精耐打击不用管 所以以扣精耐的为准
                    res_dict[caster]['百战技能详情'][skill_name] = [0, 0, 0, 0, '']
                    res_dict[caster]['百战技能'][skill_name] = res_temp[5]
            if skill_name in res_dict[caster]['百战技能详情'].keys():
                # 用来处理找不到技能重数的问题，  部分子技能等级一直为1 会错误的判断技能重数，所以这里一直取最高
                if res_temp[4] not in baizhan_exskilllist:  # 排除部分技能
                    if int(res_dict[caster]['百战技能'][skill_name]) < int(res_temp[5]):
                        res_dict[caster]['百战技能'][skill_name] = res_temp[5]
            if damage_type == 'skill.J':
                num = damage_str.split(':')[-1]
                num = int(num.replace('.', ''))
                if num > 0:
                    res_dict[caster]['精神回复'] += num
                    res_dict[caster]['百战技能详情'][skill_name][2] += num
                else:
                    res_dict[caster]['精神打击'] += num
                    res_dict[caster]['百战技能详情'][skill_name][0] += num
                if not res_dict[caster]['百战技能详情'][skill_name][-1]:
                    res_dict[caster]['百战技能详情'][skill_name][-1] = '精'
            elif damage_type == 'skill.N':
                num = damage_str.split(':')[-1]
                num = int(num.replace('.', ''))
                if num > 0:
                    res_dict[caster]['耐力回复'] += num
                    res_dict[caster]['百战技能详情'][skill_name][3] += num
                else:
                    res_dict[caster]['耐力打击'] += num
                    res_dict[caster]['百战技能详情'][skill_name][1] += num
                if not res_dict[caster]['百战技能详情'][skill_name][-1]:
                    res_dict[caster]['百战技能详情'][skill_name][-1] = '耐'
            elif damage_type == 'skill.25' or damage_type == 'buff.25':
                res_dict[caster]['百战技能治疗'] += num
            else:
                res_dict[caster]['百战技能伤害'] += num
        elif ispozhan(res_temp[4]):
            res_dict[caster]['破绽伤害'] += num
            res_dict[caster]['击破次数'] += 1
        if num != 0:
            if damage_type == 'skill.1' or damage_type == 'skill.13' or damage_type == 'buff.1' or damage_type == 'buff.13':
                # 伤害 和 伤害吸收
                res_dict[caster]['总伤害'] += num
            elif damage_type == 'skill.25' or damage_type == 'buff.25':  # 治疗   过量治疗不计入
                res_dict[caster]['总治疗'] += num
        if damage_type != 'skill.':  # 去掉没有伤害或者精耐打击数值的事件
            if isbaizhan(skill_temp[-1]) or res_temp[4] == '29906':
                # 用于找到所有百战技能和击破破绽的事件
                if res_temp[4] in baizhan_savelist:
                    # 部分技能没有伤害，所以用精耐打击来记录
                    return caster, skill_name, target
                # 这里去掉精耐打击的事件，避免和伤害事件重复
                if damage_type == 'skill.N' or damage_type == 'skill.J': return '', '', ''
                # 这里去掉治疗技能
                if damage_type == 'skill.5' or damage_type == 'skill.25': return '', '', ''
                # buff类技能通常不会造成击破破绽，所以直接去掉
                if 'buff' in damage_type: return '', '', ''
                if res_temp[4] in baizhan_exbufflist: return '', '', ''
                if res_temp[4] == '29906':
                    return caster, skill_name + str(num), target
                else:
                    return caster, skill_name, target
    return '', '', ''


def timetotime1(timestr):
    s, f, _ = timestr.split('.')
    timefloat = int(s) * 60 + int(f)
    return timefloat


def timerange(timelist, timestr, range_=5):
    realtime = timetotime1(timestr)
    new_timelist = []
    if len(timelist) == 0: return [timestr]
    for t in timelist:
        # [1,2,3,4,5,6,8,9,11] 12
        if realtime - timetotime1(t) < range_:
            new_timelist.append(t)
    new_timelist.append(timestr)
    # print(new_timelist)
    return new_timelist


def isbaizhanBoss(path, npcname_dict, allname_dict):
    # id: 模板id
    # {'szName': '卫栖梧', '阶级': '1', 'dwNpcID': '106771'},
    bossname = ''
    for i in npcname_dict.values():
        if i in baizhan_bosslevel.keys():
            bossname = baizhan_bosslevel[i]
            break
    player_num = 0
    for i in allname_dict.keys():
        if len(i) < 10:
            player_num += 1
    if bossname:
        # 只有百战的boss才会以这个方式命名
        bossname += '-%s人' % player_num
    path = path.replace('.jcl', '%s-.jcl' % bossname)
    return path


def getallskilllist(allskill_dict):
    res_dict = {}
    # 先遍历一遍字典找到存在击破破绽的时间点 并将这个时间点前一次记录合并到一起
    # 因为可能存在破绽和技能分开的情况，需要往上找
    for p, alltime in allskill_dict.items():
        res_dict[p] = {}
        time_range = []
        last_time = ''
        flag = False
        for t, skill in alltime.items():
            time_range = timerange(time_range, t)
            if flag:  # 若上一个时间找到了击破破绽，那么这次的时间 处于2秒内 则要加到上次时间的列表中
                if abs(timetotime1(t) - timetotime1(last_time)) <= 2:
                    res_dict[p][last_time].append(t)
                flag = False
            last_time = t
            for ss in skill:
                if '击破破绽' in ss:
                    res_dict[p][t] = copy.copy(time_range)
                    flag = True
                    time_range.clear()
                    break
    # print(res_dict)
    # 再遍历这个击破破绽的时间的记录
    for p, alltime in res_dict.items():
        for t in alltime.keys():  # 所有存在击破的时间点
            longlist = []
            for s in res_dict[p][t]:  # 找到记录的那个数据 并将跨行存在的所有数据合并
                longlist += allskill_dict[p][s]
            fin_list = []
            for s in longlist:  # 将统计后的数据改为str
                fin_list.append(s)
            res_dict[p][t] = fin_list
    return res_dict


def step(path, name_list, anonymous_mode):
    global now_time
    jcl = read_jcl(path)
    start_time = get_starttime(jcl)
    all_name_list, doodad_idtomodid, npc_list, master_list = name_list
    jcl_subanalysis.refreshnamelist([all_name_list, doodad_idtomodid, npc_list, master_list])
    res_dict = {}
    allplayer_baizhan = {}
    if jcl:
        for row in jcl:
            event_desc = row.split("\t")
            if event_desc[4] == '21':
                now_time = get_combattime(event_desc[1], start_time)
                caster, skillname, target = format_info_all(res_dict, event_desc[-1], all_name_list, master_list)
                if caster and caster != target:
                    if caster not in allplayer_baizhan.keys():
                        allplayer_baizhan[caster] = {}
                    if now_time not in allplayer_baizhan[caster].keys():
                        allplayer_baizhan[caster][now_time] = [now_time + skillname + '→' + target]
                    else:
                        allplayer_baizhan[caster][now_time].append(now_time + skillname + '→' + target)
    del jcl
    res_dict_tj = getallskilllist(allplayer_baizhan)
    # print(res_dict_tj)
    return res_dict, now_time, res_dict_tj


def outnum(longnum):
    if longnum > 1000000:
        return '%.1fw' % (longnum / 10000)
    else:
        return longnum


def getplayernum(all_name_list):
    playerlist = []
    for i, n in all_name_list.items():
        if len(i) != 10:
            playerlist.append(n)
    return playerlist


def local_baizhan_excludelist_get():
    global baizhan_exbufflist
    global baizhan_exskilllist
    global baizhan_savelist
    global baizhan_bosslevel
    if os.path.exists('baizhan-excludelist.csv'):
        with open('baizhan-excludelist.csv', 'r', encoding='gbk') as f:
            tempcontent = csv.DictReader(f)
            tab_temp = [row for row in tempcontent]
            print('成功读取百战排除列表')
        for row in tab_temp:
            if row['exbuff']:
                baizhan_exbufflist.append(str(row['exbuff']))
            if row['exskill']:
                baizhan_exskilllist.append(str(row['exskill']))
            if row['saveskill']:
                baizhan_savelist.append(str(row['saveskill']))
    else:
        print('没有找到百战排除列表文件')
    if os.path.exists('baizhan_level.csv'):
        with open('baizhan_level.csv', 'r', encoding='gbk') as f:
            tempcontent = csv.DictReader(f)
            for row in tempcontent:
                if row['dwNpcID'] not in baizhan_bosslevel.keys():
                    baizhan_bosslevel[row['dwNpcID']] = '-%s阶%s' % (row['阶级'], row['szName'])
            # print(baizhan_bosslevel)
            print('成功读取百战等级')
            # with open('baizhan_level.csv', 'w', encoding='gbk') as f:
            #     for i in tab_temp:
            #         f.writelines(i.replace('\t', ','))


# 虽然写的是buff 但实际上是击破破绽中寻找技能的排除列表
baizhan_exbufflist = []
baizhan_exskilllist = []
baizhan_savelist = []
baizhan_bosslevel = {}
# dataq.config_read()
# dataq.local_file_get()
# dataq.get_info_temp()
# step(path, False)
# local_baizhan_excludelist_get()
