# -*- coding；utf-8 -*-
import jcl_dataquery
import os
import csv

all_name_list, doodad_idtomodid, npc_list = {}, {}, {}
raid_bufflist = ['']
raid_skilllist = []
npc_config = []
player_npc = []
exclude_buff = []
exclude_skill = []


#  技能事件	触发者	目标	ID	level	技能数值	技能	描述	注释	buffNum	动作	mark1	npcState	触发者id	目标id
#    0       1       2   3    4       5      6   7   8    9      10   11     12           13     14

def refreshnamelist(namelist):
    global all_name_list
    global doodad_idtomodid
    global npc_list
    all_name_list, doodad_idtomodid, npc_list, _ = namelist


def sub_logtimerange(res_temp):  # 1
    return {0: 'log_mark',
            7: res_temp[1],
            }


def sub_playerin(res_temp):  # 2
    if res_temp[0] in all_name_list:
        return {0: 'player_in',
                1: all_name_list[res_temp[0]],
                13: res_temp[0]
                }
    else:
        return {0: 'player_in',
                1: res_temp[0],
                13: res_temp[0]
                }


def sub_playerout(res_temp):
    if res_temp[0] in all_name_list:
        return {0: 'player_out',
                1: all_name_list[res_temp[0]],
                13: res_temp[0]
                }
    else:
        return {0: 'player_out',
                1: res_temp[0],
                13: res_temp[0]
                }


def sub_playerfighttype(res_temp):
    if res_temp[0] in all_name_list:
        playername = all_name_list[res_temp[0]]
    else:
        playername = res_temp[0]
    return {0: 'fight_hint',
            1: playername,
            2: out_combat_type[res_temp[1]],
            7: '气血%s/%s' % (res_temp[2], res_temp[3]),
            13: res_temp[0]
            }


def sub_npcin(res_temp, excludemod):
    global player_npc
    player_npcmark = ''
    if excludemod:
        if out_name(res_temp[0], npc_list) in player_npc:
            return {}
    else:
        if out_name(res_temp[0], npc_list) in player_npc:
            player_npcmark = 'pnpc'
    # info = ["npc_in", out_name(res_temp[0], all_name_list), '', out_name(res_temp[0], npc_list),
    #         '', '', '', '', '', '', '', '', life_num, res_temp[0]]
    return {
        0: 'npc_in',
        1: out_name(res_temp[0], all_name_list),
        3: out_name(res_temp[0], npc_list),
        11: player_npcmark,
        13: res_temp[0]
    }


def sub_npcout(res_temp, excludemod):
    global player_npc
    player_npcmark = ''
    if excludemod:
        if out_name(res_temp[0], npc_list) in player_npc:
            return {}
    else:
        if out_name(res_temp[0], npc_list) in player_npc:
            player_npcmark = 'pnpc'
    # info = ["npc_out", out_name(res_temp[0], all_name_list), '', out_name(res_temp[0], npc_list),
    #         '', '', '', '', '', '', '', '', life_num, res_temp[0]]
    return {
        0: 'npc_out',
        1: out_name(res_temp[0], all_name_list),
        3: out_name(res_temp[0], npc_list),
        11: player_npcmark,
        13: res_temp[0]
    }


def sub_npcinfo(res_temp, excludemod):
    global player_npc
    if len(res_temp) != 8:
        return {}
    player_npcmark = ''
    if excludemod:
        if out_name(res_temp[0], npc_list) in player_npc:
            return {}
    else:
        if out_name(res_temp[0], npc_list) in player_npc:
            player_npcmark = 'pnpc'
    return {
        0: 'npc_info',
        1: out_name(res_temp[0], all_name_list),
        3: out_name(res_temp[0], npc_list),
        7: res_temp[1],
        8: 'X%s_Y%s_Z%s' % (res_temp[4], res_temp[5], res_temp[6]),
        11: player_npcmark,
        13: res_temp[0]
    }


def sub_npcfighttype(res_temp, excludemod):
    # info = ["fight_state", out_name(res_temp[0], all_name_list), out_combat_type[res_temp[1]],
    #         out_name(res_temp[0], npc_list), '', '', '', res_temp[2], '', '', '', '', life_num, res_temp[0],
    #         '']
    global player_npc
    if excludemod:
        if out_name(res_temp[0], npc_list) in player_npc:
            return {}
    return {
        0: 'fight_hint',
        1: out_name(res_temp[0], all_name_list),
        2: out_combat_type[res_temp[1]],
        3: out_name(res_temp[0], npc_list),
        7: '气血%s/%s' % (res_temp[2], res_temp[3]),
        13: res_temp[0]
    }


def sub_doodadin(res_temp):
    # info = ["doodad_in", get_info(out_name(res_temp[0], doodad_idtomodid), '', '3'), '', res_temp[0]]
    tmp_name = jcl_dataquery.get_info(out_name(res_temp[0], doodad_idtomodid), '', '3')
    if not tmp_name:
        tmp_name = 'D#' + res_temp[0]
    else:
        tmp_name += '#' + res_temp[0]
    return {
        0: 'doodad_in',
        1: tmp_name,
        3: out_name(res_temp[0], doodad_idtomodid),
    }


def sub_doodadout(res_temp):
    # info = ["doodad_out", get_info(out_name(res_temp[0], doodad_idtomodid), '', '3'), '', res_temp[0]]
    tmp_name = jcl_dataquery.get_info(out_name(res_temp[0], doodad_idtomodid), '', '3')
    if not tmp_name:
        tmp_name = 'D#' + res_temp[0]
    else:
        tmp_name += '#' + res_temp[0]
    return {
        0: 'doodad_out',
        1: tmp_name,
        3: out_name(res_temp[0], doodad_idtomodid),
    }


def sub_buffupdate(res_temp, excludemod, getall=False):
    global exclude_buff
    if res_temp[4] in exclude_buff:
        return {}
    player_buffmark = ''
    if getall:
        buff_temp = jcl_dataquery.get_allinfo(res_temp[4], res_temp[8], '2')
    else:
        buff_temp = jcl_dataquery.get_info(res_temp[4], res_temp[8], '2')
    if excludemod:
        if buff_temp[-1] in raid_bufflist:
            return {}
    else:
        if buff_temp[-1] in raid_bufflist:
            player_buffmark = 'pbuff'
    bufftime = (int(res_temp[6]) - int(res_temp[-1])) / 16
    if bufftime <= 0:
        bufftime = 0
    # info = ["buff", out_name(res_temp[9], all_name_list), out_name(res_temp[0], all_name_list),
    #         res_temp[4], res_temp[8], "", ] + buff_temp[:3] + \
    #        [res_temp[5], out_buff_type[res_temp[1]], '', life_num, res_temp[9], res_temp[0]]
    return {
        0: 'buff',
        1: out_name(res_temp[9], all_name_list),
        2: out_name(res_temp[0], all_name_list),
        3: res_temp[4],
        4: res_temp[8],
        6: buff_temp[0],
        7: buff_temp[1],
        8: buff_temp[2],
        9: res_temp[5],
        10: out_buff_type[res_temp[1]],
        11: player_buffmark,
        13: res_temp[9],
        14: res_temp[0],
        15: bufftime
    }


def sub_npcsay(res_temp):
    # info = ["say", res_temp[0], out_name(res_temp[2], out_say_type), '', '', '', out_name(res_temp[1], npc_list),
    #         res_temp[3], '', '', '', '', life_num, res_temp[1]]

    return {
        0: 'say',
        1: res_temp[0],
        2: out_name(res_temp[2], out_say_type),
        3: out_name(res_temp[1], npc_list),
        7: res_temp[3],
        13: res_temp[1]
    }


def sub_syswarningbox(res_temp):
    # info = ["sys_msg", res_temp[1]]
    return {
        0: 'sys_box',
        1: res_temp[-1]
    }


def sub_raidplayeradd(res_temp):
    return {
        0: 'raid_add',
        1: res_temp[1],
        2: '%s队%s' % (res_temp[0], res_temp[2]),
        13: res_temp[1]
    }


def sub_playeronlinetype(res_temp):
    return {
        0: 'online_type',
        1: res_temp[1],
        2: res_temp[2],
        13: res_temp[1],
    }


def sub_syssaybox(res_temp):  # 18
    # info = ["say", res_temp[0], out_name(res_temp[2], out_say_type), '', '', '', out_name(res_temp[1], npc_list),
    #         res_temp[3], '', '', '', '', life_num, res_temp[1]]
    return {
        0: 'sys_msg',
        1: res_temp[0],
        2: '系统',
    }


def sub_skillcastlog(res_temp, excludemod):  # 19
    global exclude_skill
    if res_temp[1] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[1], res_temp[2], '1')
    if res_temp[1] not in exclude_mainskillandcast:
        exclude_mainskillandcast.append(res_temp[1])
    player_skillmark = ''
    skill_type = 'M'
    if res_temp[1] in exclude_castskill:
        skill_type = 'S'
    if excludemod:
        if skill_temp[-1] in raid_skilllist:
            return {}
    else:
        if skill_temp[-1] in raid_skilllist:
            player_skillmark = 'pskill'
    return {
        0: 'cast_s',
        1: out_name(res_temp[0], all_name_list),
        3: res_temp[1],
        4: res_temp[2],
        6: skill_temp[0],
        7: skill_temp[1],
        8: skill_temp[2],
        9: skill_type,
        11: player_skillmark,
        13: res_temp[0],
    }


def sub_skillres(res_temp, excludemod):  # 20
    global exclude_skill
    if res_temp[1] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[1], res_temp[2], '1')
    if excludemod:
        if skill_temp[-1] in raid_skilllist:
            return {}
    return {
        0: 'selfskill_res',
        1: out_name(res_temp[0], all_name_list),
        3: res_temp[1],
        4: res_temp[2],
        6: skill_temp[0],
        7: skill_temp[1],
        8: skill_temp[2],
        11: res_temp[3],
        13: res_temp[0],
    }


def sub_skillnum(res_temp, excludemod):  # 21
    # info = ["skill", out_name(res_temp[0], all_name_list), out_name(res_temp[1], all_name_list),
    #         res_temp[4], res_temp[5], getdamage(res_temp[-1]), ] + skill_temp[:3] + \
    #        ['', '会心' if res_temp[6] == 'true' else '未会心', out_skillorbuff[res_temp[3]], life_num,
    #         res_temp[0], res_temp[1]]
    # {arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9} - -
    # (arg1)dwCaster：施放者\
    # (arg2)dwTarget：目标\
    # (arg3)bReact：是否为反击\
    # (arg4)nType：Effect类型\
    # (arg5)dwID: Effect的ID - - \
    # (arg6)dwLevel：Effect的等级\
    # (arg7)bCriticalStrike：是否会心\
    # (arg8)nCount：tResultCount数据表中元素个数\
    # (arg9)tResultCount：数值集合
    global exclude_skill
    global primary_skill
    global sub_skill
    player_castmark = ''
    if len(res_temp) < 9: return {0: 'unknow'}
    if res_temp[4] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[4], res_temp[5], res_temp[3])
    if excludemod:
        if res_temp[3] == '1':
            if skill_temp[-1] in raid_skilllist:
                return {}
        elif res_temp[3] == '2':
            if skill_temp[-1] in raid_bufflist:
                return {}
    else:
        if res_temp[3] == '1':
            if skill_temp[-1] in raid_skilllist:
                player_castmark = 'p'
        elif res_temp[3] == '2':
            if skill_temp[-1] in raid_bufflist:
                player_castmark = 'p'
    skill_casttype = ''
    # 直接技能造成的伤害需要根据技能类别来判断子母技能类型，但是buff类伤害直接可以判断为子技能
    if res_temp[3] == '1':
        if skill_temp[-1] in primary_skill:
            skill_casttype = 'M'
        elif skill_temp[-1] in sub_skill:
            skill_casttype = 'S'
        if res_temp[4] in primarymore_skill:  # 当处于强制母技能列表时改为M
            skill_casttype = 'M'
        elif res_temp[4] in exclude_mainskill or res_temp[4] in exclude_mainskillandcast:  # 当处于排除列表时  强制改为s
            skill_casttype = 'S'
    else:
        skill_casttype = 'S'
    if isinstance(res_temp[8], dict):
        num, damage_str, damage_type = getdamage(res_temp[-1])
    else:
        # 因为luatable中 如果1为第一个元素那么[1]会被省略，简略的格式化没有考虑这个问题，所以如果整个数据中下标8不是字典，那就是被省略的这个[1]
        num, damage_str, damage_type = getdamage(res_temp[-1])
        damage_str += '阳性内功总伤害:%s' % res_temp[8]
    if '8' in damage_type:
        act = '吸血'
    elif '7' in damage_type:
        act = '反弹'
    else:
        act = '会心' if res_temp[6] == 'true' else '未会心'
    skill_name = skill_temp[0]
    if 'J' in damage_type:
        skill_name += '#精神打击'
    elif 'N' in damage_type:
        skill_name += '#耐力打击'
    if '7' in damage_type or '8' in damage_type:  # 如果是反弹 和 吸血 那么需要调换一下 释放者 和目标的位置
        return {
            0: 'skill',
            2: out_name(res_temp[0], all_name_list),
            1: out_name(res_temp[1], all_name_list),
            3: res_temp[4],
            4: res_temp[5],
            5: num,
            6: skill_name,
            7: skill_temp[1],
            8: skill_temp[2],
            # 反弹和吸血不需要判断技能类型
            10: act,
            11: player_castmark + out_skillorbuff[res_temp[3]] + damage_type,
            14: res_temp[0],
            13: res_temp[1],
            15: damage_str,
        }
    else:
        return {
            0: 'skill',
            1: out_name(res_temp[0], all_name_list),
            2: out_name(res_temp[1], all_name_list),
            3: res_temp[4],
            4: res_temp[5],
            5: num,
            6: skill_name,
            7: skill_temp[1],
            8: skill_temp[2],
            9: skill_casttype,
            10: act,
            11: player_castmark + out_skillorbuff[res_temp[3]] + damage_type,
            13: res_temp[0],
            14: res_temp[1],
            15: damage_str,
        }


def sub_skillblock(res_temp, excludemod):  # 22
    global exclude_skill
    if res_temp[3] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[3], res_temp[4], res_temp[2])
    player_skillmark = ''
    if excludemod:
        if skill_temp[-1] in raid_skilllist:
            return {}
    else:
        if skill_temp[-1] in raid_skilllist:
            player_skillmark = 'p'
    return {
        0: 'block',
        1: out_name(res_temp[0], all_name_list),
        2: out_name(res_temp[1], all_name_list),
        3: res_temp[3],
        4: res_temp[4],
        6: skill_temp[0],
        7: skill_temp[1],
        8: skill_temp[2],
        10: '格挡',
        11: player_skillmark + out_skillorbuff[res_temp[2]],
        13: res_temp[0],
        14: res_temp[1],
    }


def sub_skillimmune(res_temp, excludemod):  # 23
    global exclude_skill
    if res_temp[3] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[3], res_temp[4], res_temp[2])
    player_skillmark = ''
    if excludemod:
        if skill_temp[-1] in raid_skilllist:
            return {}
    else:
        if skill_temp[-1] in raid_skilllist:
            player_skillmark = 'p'
    return {
        0: 'immune',
        1: out_name(res_temp[0], all_name_list),
        2: out_name(res_temp[1], all_name_list),
        3: res_temp[3],
        4: res_temp[4],
        6: skill_temp[0],
        7: skill_temp[1],
        8: skill_temp[2],
        10: '免疫',
        11: player_skillmark + out_skillorbuff[res_temp[2]],
        13: res_temp[0],
        14: res_temp[1],
    }


def sub_skillmiss(res_temp, excludemod):  # 24
    global exclude_skill
    if res_temp[3] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[3], res_temp[4], res_temp[2])
    player_skillmark = ''
    if excludemod:
        if skill_temp[-1] in raid_skilllist:
            return {}
    else:
        if skill_temp[-1] in raid_skilllist:
            player_skillmark = 'p'
    return {
        0: 'miss',
        1: out_name(res_temp[0], all_name_list),
        2: out_name(res_temp[1], all_name_list),
        3: res_temp[3],
        4: res_temp[4],
        6: skill_temp[0],
        7: skill_temp[1],
        8: skill_temp[2],
        10: '偏离',
        11: player_skillmark + out_skillorbuff[res_temp[2]],
        13: res_temp[0],
        14: res_temp[1],
    }


def sub_skillhit(res_temp, excludemod):  # 25
    global exclude_skill
    if res_temp[3] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[3], res_temp[4], res_temp[2])
    player_skillmark = ''
    if excludemod:
        if skill_temp[-1] in raid_skilllist:
            return {}
    else:
        if skill_temp[-1] in raid_skilllist:
            player_skillmark = 'p'
    return {
        0: 'skill_end',
        1: out_name(res_temp[0], all_name_list),
        2: out_name(res_temp[1], all_name_list),
        3: res_temp[3],
        4: res_temp[4],
        6: skill_temp[0],
        7: skill_temp[1],
        8: skill_temp[2],
        10: '命中',
        11: player_skillmark + out_skillorbuff[res_temp[2]],
        13: res_temp[0],
        14: res_temp[1],
    }


def sub_skilldodge(res_temp, excludemod):  # 26
    global exclude_skill
    if res_temp[3] in exclude_skill:
        return {}
    skill_temp = jcl_dataquery.get_info(res_temp[3], res_temp[4], res_temp[2])
    player_skillmark = ''
    if excludemod:
        if skill_temp[-1] in raid_skilllist:
            return {}
    else:
        if skill_temp[-1] in raid_skilllist:
            player_skillmark = 'p'
    return {
        0: 'dodge',
        1: out_name(res_temp[0], all_name_list),
        2: out_name(res_temp[1], all_name_list),
        3: res_temp[3],
        4: res_temp[4],
        6: skill_temp[0],
        7: skill_temp[1],
        8: skill_temp[2],
        10: '闪避',
        11: player_skillmark + out_skillorbuff[res_temp[2]],
        13: res_temp[0],
        14: res_temp[1],
    }


def sub_skillheal(res_temp, excludemod):  # 27
    if excludemod:
        return {}
    if res_temp[1][0] != '-':
        mark = '生命获取'
    else:
        mark = '生命移除'
    return {
        0: 'DeltaLife',
        2: out_name(res_temp[0], all_name_list),
        5: abs(int(res_temp[1])),
        10: mark,
        14: res_temp[0],
    }


def sub_death(res_temp):  # 28
    # if len(res_temp) != 1:  # 部分重伤记录只有被重伤的id
    return {
        0: 'death',
        1: '' if len(res_temp) == 1 else out_name(res_temp[1], all_name_list),
        2: out_name(res_temp[0], all_name_list),
        13: '' if len(res_temp) == 1 else res_temp[1],
        14: res_temp[0],
    }


def sub_pos(res_temp):
    return {
        0: 'pos',
        1: out_name(res_temp[1], all_name_list),
        3: out_name(res_temp[0], npc_list),
        8: 'X%s_Y%s_Z%s' % (res_temp[2], res_temp[3], res_temp[4]),
        7: res_temp[0],
        13: res_temp[1],
    }


def out_name(id_, dict_):
    return str(dict_.get(id_, id_))


def getdamage(res_):
    damage_all = 0
    damage_str = ''
    damage_type = '.'
    if res_['13'] != '0':  # 有效伤害  1
        damage_all += abs(int(res_['13']))
        damage_str += '有效伤害:%s.' % res_['13']
        damage_type += '1'
    if res_['14'] != '0':  # 有效治疗  2
        damage_all += abs(int(res_['14']))
        damage_type += '2'
    # if len(res_.keys()) > 2:
    if '11' in res_.keys():  # 6
        damage_str += '招架:%s.' % res_['11']
        damage_type += '6'
    elif '6' in res_.keys():  # 5
        damage_str += '总治疗:%s.' % res_['6']
        damage_str += '有效治疗:%s.' % res_['14']
        damage_type += '5'
    elif '9' in res_.keys():  # 3
        damage_str += '伤害吸收:%s.' % res_['9']
        damage_type += '3'
    elif '5' in res_.keys():  # 反弹伤害会单独一行，但是没有算在有效伤害中，所以需要加进去  7
        damage_str += '反弹:%s.' % res_['5']
        damage_all += int(res_['5'])
        damage_type += '7'
    elif '7' in res_.keys():  # 吸血会单独一行，但是没有算在有效治疗中，也无法判断是否是有效治疗  8
        damage_str += '吸血:%s.' % res_['7']
        damage_type += '8'
    elif '8' in res_.keys():  # 4
        damage_str += '治疗吸收:%s.' % res_['8']
        damage_type += '4'
    elif '18' in res_.keys():  # 耐力打击
        damage_str += '耐力打击:%s.' % res_['18']
        damage_type += 'N'
    elif '17' in res_.keys():  # 耐力打击
        damage_str += '精神打击:%s.' % res_['17']
        damage_type += 'J'
    if '0' in res_.keys():  # 外功
        damage_str += '外功总伤害:%s.' % res_['0']
    elif '3' in res_.keys():  # 阴性
        damage_str += '阴性内功总伤害:%s.' % res_['3']
    elif '2' in res_.keys():  # 混元
        damage_str += '混元内功总伤害:%s.' % res_['2']
    elif '4' in res_.keys():  # 毒性
        damage_str += '毒性内功总伤害:%s.' % res_['4']
    return damage_all, damage_str, damage_type


# 0 外功
# 1 阳性
# 2 混元
# 3 阴性
# 4 毒性伤害
# 5 反弹
# 6 总治疗 贯体回血
# 7 吸血
# 8 治疗吸收
# 9 伤害吸收
# 10
# 11 招架  注意这里不存在总伤害（11+13不是总伤害，因为招架和有效伤害的结算顺序不同）
# 12
# 13 有效伤害
# 14 有效治疗

# 读取排除列表
def local_excludelist_get():
    global raid_bufflist
    global raid_skilllist
    global npc_config
    global player_npc
    global exclude_buff
    global exclude_skill
    if os.path.exists('excludelist.csv'):
        with open('excludelist.csv', 'r', encoding='gbk') as f:
            tempcontent = csv.DictReader(f)
            tab_temp = [row for row in tempcontent]
            print('成功读取玩家技能配置列表（excludelist.csv）')
        for row in tab_temp:
            if row['buff']:
                raid_bufflist.append(row['buff'])
            if row['skill']:
                raid_skilllist.append(row['skill'])
            if row['npc']:
                npc_config.append(row['npc'])
            if row['pet']:
                player_npc.append(row['pet'])
            if row['exbuff']:
                exclude_buff.append(row['exbuff'])
            if row['exskill']:
                exclude_skill.append(row['exskill'])
        # print(raid_bufflist)
        # print(raid_skilllist)
        # print(npc_config)
        # print(player_npc)
        # print(exclude_buff)
        # print(exclude_skill)
    else:
        print('没有找到玩家技能配置列表（excludelist.csv）')


def local_excludelistskill_get():
    global primary_skill  # 主要技能的归类值
    global primarymore_skill  # 上面归类遗漏的skillid值
    global exclude_mainskill  # 排除瞬发类不是母技能的m技能  引导子技能 之类的
    global exclude_castskill  # 排除蓄力类的母技能 （默认蓄力一定为母技能  这里是排除项）
    global sub_skill  # 玩家子技能的归类值
    if os.path.exists('excludelist_more.csv'):
        with open('excludelist_more.csv', 'r', encoding='gbk') as f:
            tempcontent = csv.DictReader(f)
            tab_temp = [row for row in tempcontent]
            print('成功读取额外技能排除列表（excludelist_more.csv）')
        for row in tab_temp:
            for i in ['primary_skill', 'primarymore_skill', 'exclude_mainskill', 'exclude_castskill', 'sub_skill']:
                if i in row.keys():
                    if i == 'primary_skill' and row[i]:
                        if row[i] not in primary_skill:
                            primary_skill.append(row[i])
                            # print(row[i])
                    elif i == 'primarymore_skill' and row[i]:
                        if row[i] not in primarymore_skill:
                            primarymore_skill.append(row[i])
                            # print(row[i])
                    elif i == 'exclude_mainskill' and row[i]:
                        if row[i] not in exclude_mainskill:
                            exclude_mainskill.append(row[i])
                            # print(row[i])
                    elif i == 'exclude_castskill' and row[i]:
                        if row[i] not in exclude_castskill:
                            exclude_castskill.append(row[i])
                            # print(row[i])
                    elif i == 'sub_skill' and row[i]:
                        if row[i] not in sub_skill:
                            sub_skill.append(row[i])
                            # print(row[i])
    else:
        print('没有额外技能排除列表（excludelist_more.csv）,仅使用默认配置')


out_skillorbuff = {
    '1': 'skill',
    '2': 'buff'
}
out_say_type = {
    '14': "近聊",
    '16': '地图',
    '22': '世界频道',
}
out_combat_type = {
    'true': '进入战斗',
    'false': '离开战斗'
}
out_buff_type = {
    'true': '消失',
    'false': '获取'
}

primary_skill = [
    '10572',  # 门派特殊武器1
    '10261',  # 门派特殊武器2
    '10213',  # 门派特殊武器3
    '10071',  # 药品
    '10005',  # 平砍/坐骑   也就是技能栏江湖那一页的部分技能
    '10082',  # 通用轻功 / 大轻功
    '10622',  # 药宗 输出
    '10623',  # 药宗 治疗
    '10624',  # 药宗
    '10625',  # 药宗
    '10017',  # 天策 穿云 龙牙 套路
    '10023',  # 天策 雷 火 山套路
    '10024',  # 天策 突 灭 疾套路
    '10061',  # 天策 马上套路
    '10070',  # 七秀 输出1
    '10068',  # 七秀 输出2
    '10072',  # 七秀 通用套路
    '10069',  # 七秀 治疗
    '10171',  # 五毒 输出1
    '10172',  # 五毒 输出2
    '10173',  # 五毒 宠物
    '10174',  # 五毒 治疗
    '10440',  # 长歌 套路1
    '10441',  # 长歌 套路2
    '10443',  # 长歌 套路3
    '10442',  # 长歌 套路4
    '10018',  # 万花 套路1
    '10019',  # 万花 套路4 治疗
    '10089',  # 万花 套路2
    '10088',  # 万花 套路3
    '10219',  # 唐门 套路1
    '10220',  # 唐门 套路2
    '10216',  # 唐门 套路3
    '10218',  # 唐门 套路4
    '10000',  # 纯阳 套路1
    '10009',  # 纯阳 套路2
    '10011',  # 纯阳 套路4
    '10012',  # 纯阳 套路3
    '10383',  # 苍云 套路1
    '10384',  # 苍云 套路2
    '10385',  # 苍云 套路4
    '10386',  # 苍云 套路3  盾飞后刀系技能
    '10590',  # 凌雪阁 套路1
    '10589',  # 凌雪阁 套路2
    '10588',  # 凌雪阁 套路3
    '10586',  # 凌雪阁 套路4
    '10031',  # 少林 套路1
    '10033',  # 少林 套路2
    '10034',  # 少林 套路3
    '10032',  # 少林 套路4
    '10264',  # 丐帮 套路1
    '10265',  # 丐帮 套路2
    '10263',  # 丐帮 套路3
    '10296',  # 丐帮 套路4
    '10146',  # 藏剑 套路1
    '10148',  # 藏剑 套路2
    '10149',  # 藏剑 套路3
    '10150',  # 藏剑 套路4
    '10467',  # 霸刀 套路1
    '10468',  # 霸刀 套路2
    '10466',  # 霸刀 套路3
    '10465',  # 霸刀 套路4
    '10235',  # 明教 套路1
    '10236',  # 明教 套路2
    '10238',  # 明教 套路3
    '10237',  # 明教 套路4
    '10614',  # 衍天 套路1
    '10617',  # 衍天 套路2
    '10618',  # 衍天 套路3
    '10619',  # 衍天 套路4
    '10535',  # 蓬莱 套路1
    '10541',  # 蓬莱 套路2
    '10540',  # 蓬莱 套路3
    '10539',  # 蓬莱 套路4
    '10708',  # 刀宗 套路1
    '10707',  # 刀宗 套路2
    '10706',  # 刀宗 套路3
    '10697',  # 刀宗 套路4
    '10760',  # wanlin 1
    '10759',  # wanlin 2
    '10755',  # wanlin 3
    '10761',  # wanlin 1
    '100002',  # 无界轻功通用
    '10780',  # 段氏
    '10781',  # 段氏
    '10782',  # 段氏 指法
    '10783',  # 段氏 苍耳游
    '10853', # 五香楼
    '10852',
    '10851',
    '10820'

]

# 用于判断没有被归类的主要技能  蓄力技能一定是M 这里只用写瞬发类的
primarymore_skill = [
    '36292',  # 幻击
    '32742',  # 诡鉴冥微
    '17587',  # 飞星拉回  遁影
    '15039',  # 移形换影 长歌吃影子
    '30769',  # 阵云结晦
    '30855',  # 阵云结晦2
    '30856',  # 阵云结晦3
    '32381',  # 落子无悔
    '35661',  # 瞬发引羽
    '37267',  # 墨海临渊
    '37316',  # 芳姿畅音
    '34344',  # 正律和鸣
    '36099',  # 际地蟠天
    '2209',  # 瞬发蝎心
    '38511',  # 一阳来复
    '38438',  # 瞬发引窍
    '38806',  # 骤风送的劈
]
# 用于屏蔽瞬发类的母技能  一般是奇穴触发的技能 引导或  平砍等
exclude_mainskill = [
    '23951',  # 贯体效果
    # '14140',  # 徵
    # '3093', # 暴雨梨花针
    # '18672', # 百里追魂
    '3365',  # 重弩攻击
    '537',  # 名动四方
    '573',  # 满堂势
    '401',  # 破风
    '14230',  # 阳春白雪主动
    '23712',  # 献祭毒爆
    '559',  # 剑神无我  现在直接用婆罗门
    '15',  # 连环双刀
    '11',  # 六合棍
    '12',  # 梅花枪法
    '16',  # 判官笔法
    '14',  # 长拳
    '4326',  # 大漠刀法
    '35894',  # 风矢
    '3121',  # 罡风镖法
    '27451',  # 裁叶饮刃
    '2183',  # 大荒笛法
    '13039',  # 卷雪刀
    '13',  # 三才剑法
    '14063',  # 五音六律
    '32974',  # 云刀
    '31636',  # 云刀
    '32975',  # 云刀
    '19712',  # 飘摇伞击
    '25512',  # 魂击
    '24371',  # 兵主逆子技能
    '1795',  # 四季剑法  重剑
    '22126',  # 链刃
    '16419',  # 霜风刀法  双刀
    '16010',  # 霜风刀法2 组合刀
    '16820',  # 霜风刀法3 大刀
    '16822',  # 霜风刀法3 鞘刀
    '38034',  # 段氏平砍
]
exclude_castskill = [
    '15076',  # 影子的宫
    '15082',  # 奶歌影子的宫
    '3398',  # 鬼服的读条
    '42925', #傀儡
]

# 用于自动判断已经cast的技能 屏蔽相同id的瞬发母技能
# 这个表自动新增，也不用清空，每次开启后就一直存在即可
exclude_mainskillandcast = []

sub_skill = [
    '24785',  # 破招
    '10066',  # 心法 经脉等等子技能
    '10134',  # 门派套装触发效果技能
    '10135',  # 110级大附魔触发技能头衣服腰带护腕鞋子
    '10106',  # 附魔触发效果技能
    '10254',  # 水/雷/龙门飞剑等等特效武器触发效果技能
    '10285',  # 纯阳 部分奇穴秘籍大附魔技能
    '10160',  # 特效武器/橙武特效
    '10227',  # 天罗诡道阵法
    '10226',  # 惊羽诀阵法
    '10450',  # 莫问阵法
    '10287',  # 七秀 部分奇穴秘籍大附魔技能
    '10249',  # 明尊琉璃体阵法
    '10633',  # 药宗 子技能
    '10022',  # 天策 子技能
    '10073',  # 七秀 子技能
    '10288',  # 七秀 子技能 治疗
    '10191',  # 五毒 子技能
    '10280',  # 五毒 奇穴
    '10446',  # 长歌 子技能
    '10027',  # 万花 子技能
    '10221',  # 唐门 子技能
    '10462',  # 霸刀 子技能
    '10037',  # 纯阳 子技能
    '10393',  # 苍云 子技能
    '10001',  # 少林 子技能
    '10196',  # 少林 奇穴
    '10100',  # 少林 阵法  输出
    '10271',  # 丐帮 子技能
    '10299',  # 丐帮 子技能2
    '10269',  # 丐帮 阵法
    '10103',  # 纯阳 阵法  剑纯
    '10239',  # 明教 子技能
    '10587',  # 凌雪阁 阵法
    '10592',  # 凌雪阁 子技能
    '10593',  # 凌雪阁 奇穴
    '10469',  # 霸刀 阵法
    '10151',  # 藏剑 子技能
    '10291',  # 藏剑 奇穴
    '10161',  # 藏剑 阵法
    '10621',  # 衍天宗 子技能
    '10077',  # 纯阳 阵法  气纯
    '10567',  # 蓬莱 阵法
    '10534',  # 蓬莱 子技能
    '10101',  # 天策 输出阵
    '10710',  # 刀宗 子技能
    '10036',  # 万花 阵法 治疗
    '10076',  # 天策 阵法 防御
    '10102',  # 万花 阵法 伤害
    '10078',  # 七秀 阵法 治疗
    '10104',  # 七秀 阵法 伤害
    '10193',  # 五毒 阵法 治疗
    '10194',  # 五毒 阵法 伤害
    '10248',  # 明教 阵法 伤害
    '10628',  # 药宗 阵法 伤害
    '10629',  # 药宗 阵法 治疗
    '10757',  # 万灵山庄 阵法
    '10762',  # wanlin qixue
    '10763',  # wanlin1
    '0',  # 通用
    '100009',  # 无界剑纯
    '100026',  # 无界傲雪
    '100037',  # 无界花间
    '100040',  # 无界花间2
    '100078',  # 无界气纯
    '100083',  # 无界奶秀
    '100085',  # 无界奶秀2
    '100093',  # 无界奶秀3
    '100109',  # 无界奶花1
    '100112',  # 无界奶花2
    '100352',  # 无界傲雪2
    '100384',  # 无界傲雪3
    '100392',  # 无界冰心1
    '100393',  # 无界冰心2
    '100394',  # 无界冰心3
    '100420',  # 无界铁牢1
    '100432',  # 无界铁牢2
    '100446',  # 无界剑纯1
    '100457',  # 无界花间3
    '100485',  # 无界花间4
    '100509',  # 无界奶秀4
    '100521',  # 无界傲雪4
    '100555',  # 无界气纯2
    '100568',  # 无界铁牢3
    '100575',  # 无界奶花3
    '100576',  # 无界奶花4
    '100583',  # 无界冰心4
    '100605',  # 无界铁牢4
    '100619',  # 无界焚影1
    '100621',  # 无界焚影2
    '100625',  # 无界焚影3
    '100626',  # 无界焚影4
    '100627',  # 无界明尊1
    '100628',  # 无界明尊2
    '100629',  # 无界明尊3
    '100630',  # 无界明尊4
    '100639',  # 无界唐门
    '100640',  # 无界田螺1
    '100641',  # 无界唐门2
    '100643',  # 无界鲸鱼1
    '100652',  # 无界丐帮1
    '100656',  # 无界毒经1
    '100658',  # 无界毒经2
    '100659',  # 无界毒经3
    '100681',  # 无界奶毒1
    '100682',  # 无界奶毒2
    '100683',  # 无界奶毒3
    '100724',  # 无界藏剑1
    '100729',  # 无界藏剑2
    '100848',  # 无界丐帮2
    '100915',  # 无界藏剑3
    '100950',  # 无界鲸鱼2
    '100995',  # 无界霸刀1
    '100996',  # 无界霸刀2
    '100997',  # 无界霸刀3
    '100998',  # 无界霸刀4
    '101026',  # 无界苍云1
    '101027',  # 无界苍云2
    '101028',  # 无界苍云3
    '101092',  # 无界蓬莱
    '101093',  # 无界蓬莱2
    '101094',  # 无界蓬莱3
    '101095',  # 无界蓬莱4
    '101126',  # 无界长歌
    '101127',  # 无界长歌2
    '101128',  # 无界长歌3
    '101129',  # 无界奶歌
    '101130',  # 无界奶歌2
    '101131',  # 无界奶歌3
    '101175',  # 无界凌雪1
    '101323',  # 无界凌雪2
    '101356',  # 无界药宗1
    '101376',  # 无界刀宗1
    '101377',  # 无界刀宗2
    '101378',  # 无界刀宗3
    '101379',  # 无界刀宗4
    '101401',  # 无界药奶
    '101418',  # 无界无方
    '101431',  # 无界药奶2
    '101451',  # 无界衍天
    '101465',  # 无界衍天2
    '101472',  # 无界衍天3
    '101717',  # 无界鲸鱼3
    '101718',  # 无界鲸鱼4
    '101719',  # 无界鲸鱼5
    '101720',  # 无界鲸鱼6
    '101744',  # 无界少林1
    '101745',  # 无界少林2
    '101747',  # 无界少林3
    '101748',  # 无界少林4
    '101749',  # 无界洗髓
    '101750',  # 无界洗髓1
    '101751',  # 无界洗髓2
    '101874',  # 无界田螺2
    '101942',  # 无界田螺3
    '101992',  # 无界万灵
    '101993',  # 无界万灵2
    '102090',  # 无界蓬莱5
    '102110',  # 无界蓬莱6
    '10854', # 五香楼
    '10855'


]
