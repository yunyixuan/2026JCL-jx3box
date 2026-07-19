# -*- coding；utf-8 -*-
import os
import ast
import csv
import requests
import time
import json
import re


#
def get_namelist(path, anonymous_mode):
    with open(path, "r", encoding='gbk') as f:
        log = f.readlines()
        name_all = []
        doodad_all = []
        for l in log:
            line1 = l.split('\t')
            if line1[4] == '4' or line1[4] == '8':
                infolist = line1[-1][1:-1].split(',')
                if len(infolist) < 5: continue
                name_all.append((infolist[0], infolist[1].replace('"', ''), infolist[2], infolist[3]))
                # print((infolist[0], infolist[1].replace('"',''), infolist[2], infolist[3]))
            elif line1[4] == '12':
                infolist = line1[-1][1:-1].split(',')
                doodad_all.append((infolist[0], infolist[1]))
    # guize1 = re.compile(r"[48]\t{(\d+?),\"(.*?)\",(\d+?),(\d+?),")  # 名称列表 [id] [名称] [模板id] [归属门派]
    # name_all = guize1.findall(log, endpos=100000000)  # 只查找最多约100mb的文件
    all_name_list = {}  # 这个表为 id ：名称 包含玩家与npc
    master_list = {}  # 这个表为 id : 归属者 用来判断宠物归属 暂时不用
    npc_list = {}  # 这个表为 id : 模板id
    count = 0
    for name in name_all:
        # npc  id : 模板id
        if len(name[0]) == 10:  # id : 模板id   NPC专属
            if name[2] not in npc_list.keys():
                npc_list[name[0]] = name[2]  # npc这以 模板id来记录   id：模板id
        # 总表  id：名称
        if name[0] not in all_name_list.keys():  # 总表  id：名称
            if name[-1] in Kungfu_to_color.keys():  # 给玩家名称后面加上心法后缀
                if anonymous_mode:
                    count += 1
                    all_name_list[name[0]] = 'player%s' % count + Kungfu_to_color[name[-1]][-1]
                else:
                    all_name_list[name[0]] = name[1] + Kungfu_to_color[name[-1]][-1]
            # elif name[0] in npc_list.keys():  # 给npc名称加上模板id后缀
            #     all_name_list[name[0]] = name[1] + '#%s' % npc_list[name[0]]
            else:
                # 这里处理npc
                if name[1] == '':  # 若名字为空，那么就强制名字为模板id
                    all_name_list[name[0]] = 'M#' + npc_list.get(name[0], '')
                else:
                    all_name_list[name[0]] = name[1]
        else:  # 处于总表中时，需要判断之前的名字是否为空，若为空那么需要再次重命名
            if all_name_list[name[0]]:
                if all_name_list[name[0]][0] == '#':  # 当匹配多次时，可能前几次匹配到的是空名字(即名字第一个位置是#)，所以需要额外判定一下
                    if name[-1] in Kungfu_to_color.keys():  # 给玩家名称后面加上心法后缀
                        if anonymous_mode:
                            count += 1
                            all_name_list[name[0]] = 'player%s' % count + Kungfu_to_color[name[-1]][-1]
                        else:
                            all_name_list[name[0]] = name[1] + Kungfu_to_color[name[-1]][-1]
                    else:
                        all_name_list[name[0]] = name[1]
        # npc归属  id : 玩家id
        if len(name[-1]) != 10 and name[-1] != '0':  # id : 玩家id   NPC归属于玩家
            master_list[name[0]] = name[-1]  # 这里有可能初始判定npc归属有问题，所以如果碰到重复的直接覆盖前面的归属
    all_name_list = rename_master(all_name_list, master_list)
    all_name_list = rename_items(all_name_list, npc_list)  # 将相同名字的npc标记顺序
    # 交互物件
    # guize2 = re.compile(r"12\t{(\d+?),(\d+?),")  # 名称列表 [id][模板id]
    # doodad_all = guize2.findall(log)
    doodad_idtomodid = {}
    for name in doodad_all:
        doodad_idtomodid[name[0]] = name[1]
    return all_name_list, doodad_idtomodid, npc_list, master_list


# 老的方法 暂时没用
def get_namelist_old(path, anonymous_mode):
    with open(path, "r", encoding='gbk') as f:
        log = f.read()
    guize1 = re.compile(r"[48]\t{(\d+?),\"(.*?)\",(\d+?),(\d+?),")  # 名称列表 [id] [名称] [模板id] [归属门派]
    name_all = guize1.findall(log, endpos=100000000)  # 只查找最多约100mb的文件
    all_name_list = {}  # 这个表为 id ：名称 包含玩家与npc
    master_list = {}  # 这个表为 id : 归属者 用来判断宠物归属 暂时不用
    npc_list = {}  # 这个表为 id : 模板id
    count = 0
    for name in name_all:
        # npc  id : 模板id
        if len(name[0]) == 10:  # id : 模板id   NPC专属
            if name[2] not in npc_list.keys():
                npc_list[name[0]] = name[2]  # npc这以 模板id来记录   id：模板id
        # 总表  id：名称
        if name[0] not in all_name_list.keys():  # 总表  id：名称
            if name[-1] in Kungfu_to_color.keys():  # 给玩家名称后面加上心法后缀
                if anonymous_mode:
                    count += 1
                    all_name_list[name[0]] = 'player%s' % count + Kungfu_to_color[name[-1]][-1]
                else:
                    all_name_list[name[0]] = name[1] + Kungfu_to_color[name[-1]][-1]
            # elif name[0] in npc_list.keys():  # 给npc名称加上模板id后缀
            #     all_name_list[name[0]] = name[1] + '#%s' % npc_list[name[0]]
            else:
                # 这里处理npc
                if name[1] == '':  # 若名字为空，那么就强制名字为模板id
                    all_name_list[name[0]] = 'M#' + npc_list.get(name[0], '')
                else:
                    all_name_list[name[0]] = name[1]
        else:  # 处于总表中时，需要判断之前的名字是否为空，若为空那么需要再次重命名
            if all_name_list[name[0]]:
                if all_name_list[name[0]][0] == '#':  # 当匹配多次时，可能前几次匹配到的是空名字(即名字第一个位置是#)，所以需要额外判定一下
                    if name[-1] in Kungfu_to_color.keys():  # 给玩家名称后面加上心法后缀
                        if anonymous_mode:
                            count += 1
                            all_name_list[name[0]] = 'player%s' % count + Kungfu_to_color[name[-1]][-1]
                        else:
                            all_name_list[name[0]] = name[1] + Kungfu_to_color[name[-1]][-1]
                    else:
                        all_name_list[name[0]] = name[1]
        # npc归属  id : 玩家id
        if len(name[-1]) != 10 and name[-1] != '0':  # id : 玩家id   NPC归属于玩家
            master_list[name[0]] = name[-1]  # 这里有可能初始判定npc归属有问题，所以如果碰到重复的直接覆盖前面的归属
    all_name_list = rename_master(all_name_list, master_list)
    all_name_list = rename_items(all_name_list, npc_list)  # 将相同名字的npc标记顺序
    # 交互物件
    guize2 = re.compile(r"12\t{(\d+?),(\d+?),")  # 名称列表 [id][模板id]
    doodad_all = guize2.findall(log)
    doodad_idtomodid = {}
    for name in doodad_all:
        doodad_idtomodid[name[0]] = name[1]
    return all_name_list, doodad_idtomodid, npc_list, master_list


def rename_master(all_name_list, master_list):
    """
    将没有名字的宠物重命名为  xx#xx的宠物
    """
    for name_id in master_list.keys():
        if name_id in all_name_list.keys():
            if all_name_list[name_id][0] == 'M':
                if master_list[name_id] in all_name_list.keys():
                    master_name = all_name_list[master_list[name_id]]
                else:
                    master_name = master_list[name_id]
                all_name_list[name_id] = master_name + '的宠物'
    return all_name_list


special_id = ['107115', '107111', '107202']  # 灵虫


def rename_items(name_list: dict, npc_list: dict):
    # 由npc_list的重复名单得到对应id，再去name_list里面重命名
    tmp1 = {}  # 重复名单
    tmp2 = {}  # 计数
    for k, v in npc_list.items():  # 遍历npc_list的值，将存在重复的npc 模板id和重复次数找出来
        if list(npc_list.values()).count(v) != 1:  # 用set再遍历 差不多
            tmp1[v] = list(npc_list.values()).count(v)
            tmp2[v] = 0
    for value in name_list.keys():  # 遍历name_list的值，将名字重命名
        if value in npc_list.keys() and name_list[value] != '':  # 不是空名字
            if npc_list[value] in tmp1.keys():  # 如果 这个id的模板id在重复列表中
                if npc_list[value] in special_id:  # 如果处于特定列表中（同名但是不同模板id的情况下）
                    for s_id in special_id:  # 全都+1
                        if s_id in tmp2.keys():
                            tmp2[s_id] += 1
                else:  # 否则就只单独+1
                    tmp2[npc_list[value]] += 1
                if name_list[value][0] == "M":
                    name_list[value] = '%s@%s' % (name_list[value], tmp2[npc_list[value]])
                else:
                    name_list[value] = '%s#%s@%s' % (name_list[value], npc_list[value], tmp2[npc_list[value]])
            else:
                if name_list[value][0] == "M":
                    name_list[value] = name_list[value]
                else:
                    name_list[value] = '%s#%s' % (name_list[value], npc_list[value])
    return name_list


def get_info(id_, level_, type_='1'):
    if type_ == '2':  # buff
        return getbuff(id_, level_)
    elif type_ == '1':  # skill
        return getskill(id_, level_)
    elif type_ == '3':  # doodad
        return getdoodad(id_)
    else:
        return ''


def get_allinfo(id_, level_, type_='1'):
    if type_ == '2':  # buff
        res = getallbuff(id_, level_)
        if res['attr'] != {}:
            if res['desc'] == {}:
                return ['', '', res['attr']['Name'], str(res['attr']['Useage'])]
            else:
                return [res['desc']['Name'], res['desc']['Desc'], res['attr']['Name'], str(res['attr']['Useage'])]
        else:
            return ['', '', '', 'None']
    elif type_ == '1':  # skill
        return getallskill(id_, level_)
    else:
        return ''


def info_temp(info_type, info_id, info_level, info_list):
    """
    使用3个临时字典，对应buff和skill信息缓存。将查询的信息保存在这个字典中，格式为：
    info_id  + "_" + info_level : getbuff/skill返回的字典
    empty临时字典用于存放获取为空的数据，防止存入缓存中，结束后清空
    """
    global temp_buff
    global temp_skill
    global temp_doodad
    global empty_buff
    global empty_skill
    global empty_doodad
    global all_temp_buff
    global all_empty_buff
    global all_temp_skill
    global all_empty_skill
    if info_type == "buff":
        if info_list[-1] == 'None' and info_list[-2] == '':
            if info_id not in empty_buff.keys():
                empty_buff['%s_%s' % (info_id, info_level)] = info_list
        else:
            if info_id not in temp_buff.keys():
                temp_buff['%s_%s' % (info_id, info_level)] = info_list
    elif info_type == "skill":
        if info_list[-1] == 'None' and info_list[-2] == '':
            if info_id not in empty_skill.keys():
                empty_skill['%s_%s' % (info_id, info_level)] = info_list
        else:
            if info_id not in temp_skill.keys():
                temp_skill['%s_%s' % (info_id, info_level)] = info_list
    elif info_type == "doodad":
        if info_list == '':
            if info_id not in empty_doodad.keys():
                empty_doodad[str(info_id)] = info_list
        else:
            if info_id not in temp_doodad.keys():
                temp_doodad[str(info_id)] = info_list
    elif info_type == "allbuff":
        if info_list == '':
            if info_id not in all_empty_buff.keys():
                all_empty_buff['%s_%s' % (info_id, info_level)] = info_list
        else:
            if info_id not in all_temp_buff.keys():
                all_temp_buff['%s_%s' % (info_id, info_level)] = info_list
    elif info_type == "allskill":
        if info_list == '':
            if info_id not in all_empty_skill.keys():
                all_empty_skill['%s_%s' % (info_id, info_level)] = info_list
        else:
            if info_id not in all_temp_skill.keys():
                all_temp_skill['%s_%s' % (info_id, info_level)] = info_list


def _sinfo_temp(info_type, info_id, info_level, info_list):
    """
    强制重命名缓存
    使用3个临时字典，对应buff和skill信息缓存。将查询的信息保存在这个字典中，格式为：
    info_id  + "_" + info_level : getbuff/skill返回的字典
    """
    global temp_buff
    global temp_skill
    if info_type == "buff":
        temp_buff['%s_%s' % (info_id, info_level)] = info_list
    elif info_type == "skill":
        temp_skill['%s_%s' % (info_id, info_level)] = info_list
    print(info_id, info_level, info_list)


def info_temp_save():
    global temp_buff
    global temp_skill
    global temp_doodad
    with open('temp_buff.txt', 'w', encoding='utf-8') as f:
        f.write(str(temp_buff))
    with open('temp_skill.txt', 'w', encoding='utf-8') as f:
        f.write(str(temp_skill))
    with open('temp_doodad.txt', 'w', encoding='utf-8') as f:
        f.write(str(temp_doodad))


def get_info_temp():
    global temp_buff
    global temp_skill
    global temp_doodad
    path_list = ['temp_buff.txt', 'temp_skill.txt', 'temp_doodad.txt']
    for temp in path_list:
        if os.path.exists(temp):
            with open(temp, 'r', encoding='utf-8') as f:
                try:
                    tempcontent = ast.literal_eval(f.read())
                    if temp == 'temp_buff.txt':
                        temp_buff.update(tempcontent)
                    elif temp == 'temp_skill.txt':
                        temp_skill.update(tempcontent)
                    elif temp == 'temp_doodad.txt':
                        temp_doodad.update(tempcontent)
                except Exception as t:
                    print("读取%s失败\n%s" % (temp, t))


def getbuff(id_, level_):
    global temp_buff
    global empty_buff
    if id_ == '0': return ['', '', '', 'None']
    if '%s_%s' % (id_, level_) in temp_buff.keys():
        return temp_buff['%s_%s' % (id_, level_)]
    if '%s_%s' % (id_, level_) in empty_buff.keys():
        return empty_buff['%s_%s' % (id_, level_)]
    if tab_buff:
        all_info = local_getbuff(id_, level_)
    else:
        all_info = getinfo_jx3box('buff', id_, level_)
    if all_info:
        out_list = [all_info['Name'], all_info['Desc'], all_info['BuffName'], str(all_info['Useage'])]
        new_outlist = []
        for c in out_list:
            if c is None:
                new_outlist.append('')
            else:
                new_outlist.append(c)
        info_temp('buff', id_, level_, new_outlist)
        return new_outlist
    else:
        info_temp('buff', id_, level_, ['', '', '', 'None'])
        return ['', '', '', 'None']


def getskill(id_, level_):
    global temp_skill
    global empty_skill
    if '%s_%s' % (id_, level_) in temp_skill.keys():
        return temp_skill['%s_%s' % (id_, level_)]
    if '%s_%s' % (id_, level_) in empty_skill.keys():
        return empty_skill['%s_%s' % (id_, level_)]
    if tab_skill:
        all_info = local_getskill(id_, level_)
    else:
        all_info = getinfo_jx3box('skill', id_, level_)
    if all_info:
        out_list = [all_info['Name'], all_info['Desc'], all_info['SkillName'], str(all_info['BelongKungfu'])]
        new_outlist = []
        for c in out_list:
            if c is None:
                new_outlist.append('')
            else:
                new_outlist.append(c)
        info_temp('skill', id_, level_, new_outlist)
        return new_outlist
    else:
        info_temp('skill', id_, level_, ['', '', '', 'None'])
        return ['', '', '', 'None']


def getallbuff(id_, level_):
    global all_temp_buff
    global all_empty_buff
    if id_ == '0': return {'attr': {}, 'desc': {}}
    if '%s_%s' % (id_, level_) in all_temp_buff.keys():
        return all_temp_buff['%s_%s' % (id_, level_)]
    if '%s_%s' % (id_, level_) in all_empty_buff.keys():
        return all_empty_buff['%s_%s' % (id_, level_)]
    if tab_buff:
        res = local_getallbuff(id_, level_)
        info_temp('allbuff', id_, level_, res)
        return res
    else:
        info_temp('allbuff', id_, level_, '')
        return {'attr': {}, 'desc': {}}


def getallskill(id_, level_):
    global all_temp_skill
    global all_empty_skill
    if '%s_%s' % (id_, level_) in temp_skill.keys():
        return temp_skill['%s_%s' % (id_, level_)]
    if '%s_%s' % (id_, level_) in empty_skill.keys():
        return empty_skill['%s_%s' % (id_, level_)]
    if tab_skill:
        res = local_getallskill(id_, level_)
        info_temp('allskill', id_, level_, res)
        return res
    else:
        info_temp('allskill', id_, level_, '')
        return {'attr': '', 'desc': ''}


def getdoodad(id_):
    global temp_doodad
    global empty_doodad
    if '%s' % id_ in temp_doodad.keys():
        return temp_doodad['%s' % id_]
    if '%s' % id_ in empty_doodad.keys():
        return empty_doodad['%s' % id_]
    if tab_doodad:
        all_info = local_getdoodad(id_)
    else:
        all_info = getinfo_jx3box('doodad', id_)
    if all_info:
        out_list = all_info['Name'] if all_info['Name'] else ''
        info_temp('doodad', id_, '', out_list)
        return out_list
    else:
        info_temp('doodad', id_, '', '')
        return ''


def getdamage(res_):
    damage_all = 0
    damage_str = ''
    damage_type = '.'
    if res_['13'] != '0':  # 有效伤害  1
        damage_all += int(res_['13'])
        damage_str += '有效伤害:%s,' % res_['13']
        damage_type += '1'
    if res_['14'] != '0':  # 有效治疗  2
        damage_all += int(res_['14'])
        damage_type += '2'
    # if len(res_.keys()) > 2:
    if '11' in res_.keys():  # 6
        damage_str += '招架:%s,' % res_['11']
        damage_type += '6'
    elif '6' in res_.keys():  # 5
        damage_str += '总治疗:%s,' % res_['6']
        damage_str += '有效治疗:%s,' % res_['14']
        damage_type += '5'
    elif '9' in res_.keys():  # 3
        damage_str += '伤害吸收:%s,' % res_['9']
        damage_type += '3'
    elif '5' in res_.keys():  # 反弹伤害会单独一行，但是没有算在有效伤害中，所以需要加进去  7
        damage_str += '反弹:%s,' % res_['5']
        damage_all += int(res_['5'])
        damage_type += '7'
    elif '7' in res_.keys():  # 吸血会单独一行，但是没有算在有效治疗中，也无法判断是否是有效治疗  8
        damage_str += '吸血:%s,' % res_['7']
        damage_type += '8'
    elif '8' in res_.keys():  # 4
        damage_str += '治疗吸收:%s,' % res_['8']
        damage_type += '4'
    elif '18' in res_.keys():  # 耐力打击
        damage_str += '耐力打击:%s,' % res_['18']
        damage_type += 'N'
    elif '17' in res_.keys():  # 耐力打击
        damage_str += '精神打击:%s,' % res_['17']
        damage_type += 'J'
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


def config_read():
    global autotype
    global data_path
    global out_encoding
    global batchanatype
    if os.path.exists('config.txt'):
        with open('config.txt', 'r', encoding='gbk') as f:
            config_ = f.readlines()
            for row_count in range(len(config_)):
                longstr = config_[row_count].replace('\n', '')
                if longstr == '[path]':
                    if config_[row_count + 1] != '':
                        data_path = config_[row_count + 1].replace('\\', '/').replace('\n', '')
                elif longstr == '[输出文件的编码]':
                    if config_[row_count + 1] in ['gbk\n', 'utf-8\n', 'gbk', 'utf-8']:
                        out_encoding = config_[row_count + 1].replace('\n', '')
                        print(out_encoding)
                elif longstr == '[实时分析的类型]':
                    if config_[row_count + 1] in ['Normal\n', 'All\n', 'Normal', 'All']:
                        autotype = config_[row_count + 1].replace('\n', '')
                elif longstr == '[多文件分析的类型]':
                    if config_[row_count + 1] in ['Normal\n', 'All\n', 'Normal', 'All']:
                        batchanatype = config_[row_count + 1].replace('\n', '')
        print('path：%s' % data_path)
        print('输出文件的编码：%s' % out_encoding)
        print('实时分析的类型：%s' % autotype)
        print('多文件分析的类型：%s' % batchanatype)


def local_file_get():
    global data_path
    global tab_buff
    global tab_descbuff
    global tab_skill
    global tab_descskill
    global tab_doodad
    global tab_mbuff
    global tab_mdescbuff
    global tab_mskill
    global tab_mdescskill
    path_list = ['/settings/skill/buff.tab', '/ui/Scheme/Case/buff.txt',
                 '/settings/skill/skills.tab', '/ui/Scheme/Case/skill.txt',
                 '/settings/DoodadTemplate.tab',
                 '/settings/skill_mobile/buff.tab', '/ui/Scheme/case_mobile/buff.txt',
                 '/settings/skill_mobile/skills.tab', '/ui/Scheme/case_mobile/skill.txt']
    for temp in path_list:
        if data_path[-9:] == '/settings':
            if os.path.exists(data_path.replace('/settings', temp)):
                with open(data_path.replace('/settings', temp), 'r', encoding='gbk') as f:
                    tempcontent = csv.DictReader(f, dialect="excel-tab")
                    print('成功读取%s' % temp)
                    if temp == '/settings/skill/buff.tab':
                        tab_buff = [row for row in tempcontent]
                    elif temp == '/ui/Scheme/Case/buff.txt':
                        tab_descbuff = [row for row in tempcontent]
                    elif temp == '/settings/skill/skills.tab':
                        tab_skill = [row for row in tempcontent]
                    elif temp == '/ui/Scheme/Case/skill.txt':
                        tab_descskill = [row for row in tempcontent]
                    elif temp == '/settings/DoodadTemplate.tab':
                        tab_doodad = [row for row in tempcontent]
                    elif temp == '/settings/skill_mobile/buff.tab':
                        tab_mbuff = [row for row in tempcontent]
                    elif temp == '/ui/Scheme/case_mobile/buff.txt':
                        tab_mdescbuff = [row for row in tempcontent]
                    elif temp == '/settings/skill_mobile/skills.tab':
                        tab_mskill = [row for row in tempcontent]
                    elif temp == '/ui/Scheme/case_mobile/skill.txt':
                        tab_mdescskill = [row for row in tempcontent]


def local_getbuff(buff_id, level=1):
    buff_id = int(buff_id)
    level = int(level)
    if buff_id > 70000:  # 从70000开始就是移动端的buff
        now_table1 = tab_mbuff
        now_table2 = tab_mdescbuff
    else:
        now_table1 = tab_buff
        now_table2 = tab_descbuff
    if not now_table1:
        return {'Name': '', 'Desc': '', 'BuffName': '', 'Useage': ''}  # 表不存在直接结束
    if buff_id > int(now_table1[len(now_table1) - 1]["ID"]):
        return {'Name': '', 'Desc': '', 'BuffName': '', 'Useage': ''}  # id超出buff范围时直接结束
    b_name, b_useage, db_name, db_decs = "", "", "", ""
    if 30000 > buff_id > 800:
        start = buff_id + int(buff_id * 0.6)
    elif 30000 < buff_id < 70000:
        start = 48000
    else:
        start = 0
    if data_version_type != 0:  # 如果是缘起 那么从头开始 因为没看过缘起的表
        start = 0
    for i in range(start, len(now_table1)):
        if now_table1[i]["ID"] == str(buff_id) and now_table1[i]["Level"] == str(level):
            b_name = now_table1[i]["Name"]
            b_useage = now_table1[i]["Useage"]
    if buff_id < 244 or buff_id > 70000:
        start = 0
    elif buff_id < 8631:
        start = buff_id
    else:
        start = 8631
    if data_version_type != 0:
        start = 0
    for e in range(start, len(now_table2)):
        if now_table2[e]["BuffID"] == str(buff_id) and now_table2[e]["Level"] == str(level):
            db_name = '%s#%s' % (now_table2[e]["Name"], now_table2[e]["IconID"])
            db_decs = now_table2[e]["Desc"]
        elif now_table2[e]["BuffID"] == str(buff_id) and now_table2[e]["Level"] == "0":
            # 因为有些buff描述表中等级标为0，所以当靠原level获取不到描述时，手动将level改成0
            db_name = '%s#%s' % (now_table2[e]["Name"], now_table2[e]["IconID"])
            db_decs = now_table2[e]["Desc"]
        elif now_table2[e]["BuffID"] == str(buff_id) and now_table2[e]["Level"] == "1":
            # 因为有些buff描述表中等级标为0，所以当靠原level获取不到描述时，手动将level改成1
            db_name = '%s#%s' % (now_table2[e]["Name"], now_table2[e]["IconID"])
            db_decs = now_table2[e]["Desc"]
    buff_info = {'Name': db_name, 'Desc': db_decs, 'BuffName': b_name, 'Useage': b_useage}
    return buff_info


def local_getskill(skill_id, level=1):
    skill_id = int(skill_id)
    level = int(level)
    if skill_id > 100000:  # 从100000开始就是移动端的buff
        now_table1 = tab_mskill
        now_table2 = tab_mdescskill
    else:
        now_table1 = tab_skill
        now_table2 = tab_descskill
    if not now_table1:
        return {'Name': '', 'Desc': '', 'SkillName': '', 'BelongKungfu': ''}  # 表不存在直接结束
    if skill_id > int(now_table1[len(now_table1) - 1]["SkillID"]):
        return {'Name': '', 'Desc': '', 'SkillName': '', 'BelongKungfu': ''}  # id超出skill范围时直接结束
    s_name, s_belongkungfu, ds_name, ds_decs = "", "", "", ""

    if 40000 > skill_id > 800:
        start = int(skill_id * 0.75)
    elif 100000 > skill_id > 40000:
        start = 30000
    else:
        start = 0
    if data_version_type != 0:
        start = 0
    for i in range(start, len(now_table1)):
        if now_table1[i]["SkillID"] == str(skill_id):  # 技能属性表不需要匹配等级
            s_name = now_table1[i]["SkillName"]
            s_belongkungfu = now_table1[i]["BelongKungfu"]
    if skill_id < 6520:
        start = skill_id
    elif skill_id < 30000:
        start = int(skill_id * 0.68)
    elif skill_id < 100000:
        start = 20400
    else:
        start = 0
    if data_version_type != 0:
        start = 0
    for e in range(start, len(now_table2)):
        if now_table2[e]["SkillID"] == str(skill_id) and now_table2[e]["Level"] == str(level):
            ds_name = '%s#%s' % (now_table2[e]["Name"], now_table2[e]["IconID"])
            ds_decs = now_table2[e]["Desc"]
        elif now_table2[e]["SkillID"] == str(skill_id) and now_table2[e]["Level"] == "0":
            ds_name = '%s#%s' % (now_table2[e]["Name"], now_table2[e]["IconID"])
            ds_decs = now_table2[e]["Desc"]
    skill_info = {'Name': ds_name, 'Desc': ds_decs, 'SkillName': s_name, 'BelongKungfu': s_belongkungfu}
    return skill_info


def local_getdoodad(id_):
    if id_ == '':
        return {'Name': ''}
    id_ = int(id_)
    if id_ > int(tab_doodad[len(tab_doodad) - 1]["ID"]):
        return {'Name': ''}
    d_name = ""
    start = 0
    if id_ > 1000:
        start = int(id_ * 0.82)
    if data_version_type != 0:
        start = 0
    for i in range(start, len(tab_doodad)):
        if tab_doodad[i]["ID"] == str(id_):  # 交互属性表不需要匹配等级
            d_name = tab_doodad[i]["Name"]
    return {'Name': d_name}


def local_getallbuff(buff_id, level=1):
    buff_id = int(buff_id)
    level = int(level)
    if buff_id > int(tab_buff[len(tab_buff) - 1]["ID"]):
        return {'attr': {}, 'desc': {}}  # id超出buff范围时直接结束
    all_info_att, all_info_desc = {}, {}
    start = 0
    if buff_id > 800:
        start = buff_id + int(buff_id * 0.6)
    for i in range(start, len(tab_buff)):
        if tab_buff[i]["ID"] == str(buff_id) and tab_buff[i]["Level"] == str(level):
            all_info_att = tab_buff[i]
    if buff_id < 244:
        start = 0
    elif buff_id < 8631:
        start = buff_id
    else:
        start = 8631
    for e in range(start, len(tab_descbuff)):
        if tab_descbuff[e]["BuffID"] == str(buff_id) and tab_descbuff[e]["Level"] == str(level):
            pass
        elif tab_descbuff[e]["BuffID"] == str(buff_id) and tab_descbuff[e]["Level"] == "0":
            # 因为有些buff描述表中等级标为0，所以当靠原level获取不到描述时，手动将level改成0
            pass
        elif tab_descbuff[e]["BuffID"] == str(buff_id) and tab_descbuff[e]["Level"] == "1":
            # 因为有些buff描述表中等级标为0，所以当靠原level获取不到描述时，手动将level改成1
            pass
        else:
            continue
        all_info_desc = tab_descbuff[e]
    return {'attr': all_info_att, 'desc': all_info_desc}


def local_getallskill(skill_id, level=1):
    skill_id = int(skill_id)
    level = int(level)
    if skill_id > int(tab_skill[len(tab_skill) - 1]["SkillID"]):
        return {'att': '', 'desc': ''}
    all_info_att, all_info_desc = {}, {}
    start = 0
    if skill_id > 800:
        start = int(skill_id * 0.75)
    for i in range(start, len(tab_skill)):
        if tab_skill[i]["SkillID"] == str(skill_id):  # 技能属性表不需要匹配等级
            all_info_att = tab_skill[i]
    if skill_id < 6520:
        start = skill_id
    elif skill_id < 30000:
        start = int(skill_id * 0.68)
    else:
        start = 20400
    for e in range(start, len(tab_descskill)):
        if tab_descskill[e]["SkillID"] == str(skill_id) and tab_descskill[e]["Level"] == str(level):
            pass
        elif tab_descskill[e]["SkillID"] == str(skill_id) and tab_descskill[e]["Level"] == "0":
            pass
        else:
            continue
        all_info_desc = tab_descskill[e]
    return {'att': all_info_att, 'desc': all_info_desc}


def jx3box_get(type_, id_, level_=''):
    # buff,id/name
    # skill,id/name
    # doodad，id/name
    time.sleep(0.2)
    data_verison = 'std'
    if data_version_type != 0:
        data_verison = 'origin'
    path = "https://node.jx3box.com/%s/id/%s?strict=1&per=10&page=1&client=%s%s" % (
        type_, id_, data_verison, '&level=' + str(level_))
    print(type_, id_, level_, ' from jx3box.com')
    info = requests.get(path)
    if info.status_code == 200:
        res = json.loads(info.content.decode("utf-8"))['list']
        if res:
            return res
        else:
            return ''
    else:
        return ''


def getinfo_jx3box(type_, id_, level_=0):
    """
    因为jx3box数据库无法直接获取 等级7而描述为等级0的信息
    所以需要将请求数据处理合并后才能得到完整信息
    """
    global onlinetype
    if not onlinetype:
        return {}
    if type_ == 'skill' and str(id_) == '23951':  # 特例需要按等级取 23951为贯体的表现技能
        res_all = jx3box_get(type_, id_, str(level_))  # 先获取没有等级时的数据 可以直接拿到带有所有等级的list
    else:
        res_all = jx3box_get(type_, id_, '')  # 先获取没有等级时的数据 可以直接拿到带有所有等级的list
    res1 = {}
    res2 = {}
    if res_all:
        res1 = res_all[0]  # 默认拿第一个
    if type_ == 'buff':
        if res1:
            if res1['BuffName'] is None and level_ != 0:  # 如果0中没有buff属性数据，那么说明需要按等级拿
                if len(res_all) == 1:  # 只有1个数据那就pass
                    pass
                elif int(level_) < len(res_all):  # 按等级取
                    res1 = res_all[int(level_)]
                else:  # 取不到就取等级1
                    res2 = res_all[1]
        if res2:  # res2有数据那么就合并到res1里面
            for key in res1.keys():
                if res1[key] is None and res2[key] is not None:
                    res1[key] = res2[key]
    if type_ == 'buff' or type_ == 'skill':
        if res1:
            if res1['Name'] is not None and res1['Name'] != 'None':
                res1['Name'] = '%s#%s' % (res1['Name'], res1['IconID'])
    return res1


def checkdatanot0():
    get_info_temp()
    global temp_buff
    global temp_skill
    global temp_doodad
    for id_ in temp_buff.keys():
        if (temp_buff[id_][0] == '' and temp_buff[id_][1] == '') or (
                temp_buff[id_][0] is None and temp_buff[id_][1] is None):
            id_s, id_l = id_.split('_')
            if tab_buff:
                all_info = local_getbuff(id_s, id_l)
            else:
                all_info = getinfo_jx3box('buff', id_s, id_l)
            if all_info:
                out_list = [all_info['Name'], all_info['Desc'], all_info['BuffName'], str(all_info['Useage'])]
                new_outlist = []
                for c in out_list:
                    if c is None:
                        new_outlist.append('')
                    else:
                        new_outlist.append(c)
                if new_outlist[0] != '' and new_outlist[1] != '':
                    _sinfo_temp('buff', id_s, id_l, new_outlist)
    for id_ in temp_skill.keys():
        if (temp_skill[id_][0] == '' and temp_skill[id_][1] == '') or (
                temp_skill[id_][0] is None and temp_skill[id_][1] is None):
            id_s, id_l = id_.split('_')
            if tab_skill:
                all_info = local_getskill(id_s, id_l)
            else:
                all_info = getinfo_jx3box('skill', id_s, id_l)
            if all_info:
                out_list = [all_info['Name'], all_info['Desc'], all_info['SkillName'], str(all_info['BelongKungfu'])]
                new_outlist = []
                for c in out_list:
                    if c is None:
                        new_outlist.append('')
                    else:
                        new_outlist.append(c)
                if new_outlist[0] != '' and new_outlist[1] != '':
                    _sinfo_temp('skill', id_s, id_l, new_outlist)
    info_temp_save()
    print('处理结束')


def temp_0clear():
    get_info_temp()
    global temp_buff
    global temp_skill
    global temp_doodad
    rmkeys = []
    for id_ in temp_buff.keys():
        if temp_buff[id_] == ['', '', '', ''] or ("\n" in id_):
            rmkeys.append(id_)
    for id_ in rmkeys:
        if id_ in temp_buff.keys():
            print('buff移除了 %s' % id_)
            del temp_buff[id_]
    rmkeys.clear()
    for id_ in temp_skill.keys():
        if temp_skill[id_] == ['', '', '', ''] or ("\n" in id_):
            rmkeys.append(id_)
    for id_ in rmkeys:
        if id_ in temp_skill.keys():
            print('skill移除了 %s' % id_)
            del temp_skill[id_]
    rmkeys.clear()
    for id_ in temp_doodad.keys():
        if temp_doodad[id_] == '' or ("\n" in id_):
            rmkeys.append(id_)
    for id_ in rmkeys:
        if id_ in temp_doodad.keys():
            print('doodad移除了 %s' % id_)
            del temp_doodad[id_]
    info_temp_save()
    print('处理结束')


# 缓存为utf-8
temp_buff = {}
temp_skill = {}
temp_doodad = {}
empty_buff = {}
empty_skill = {}
empty_doodad = {}
all_temp_buff = {}
all_empty_buff = {}
all_temp_skill = {}
all_empty_skill = {}
tab_buff = []
tab_descbuff = []
tab_skill = []
tab_descskill = []
tab_doodad = []
tab_mbuff = []
tab_mdescbuff = []
tab_mskill = []
tab_mdescskill = []
onlinetype = True
autotype = 'All'
batchanatype = 'All'
# jcl数据源以及special_list_xxx和输出均为gbk
out_encoding = 'gbk'
data_version_type = 0  # 用来区别正式服 与 缘起
data_path = ''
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

    '10756': ["#987820", '#山海心诀'],  # EBD773
    '101740': ["#987820", '#山海心诀·悟'],

    '10786': ["#85d4f2", '#周天功'],
    '102278': ["#85d4f2", '#周天功·悟'],

    '10821': ["#1f41f2", '#无相楼'],
    '102393': ["#1f41f2", '#无相楼·悟'],
    # '0': ["#ffffff", "#江湖"],
    # '1': ["#ffffff", "#江湖"]
}

# if __name__ == '__main__':
#     data_path = 'E:/unpak/table/120级·冷龙峰/累计/settings'
#     file_path = r"O:\pythondoc\jclfenxi\2025-04-12-20-34-28-25人普通太极宫(707)-侯青(131695).jcl"
#     res = get_namelist(file_path, False)
#     print(res[0])
#     print(res[1])
#     print(res[2])
#     print(res[3])
# print(local_getskill(101005,1))
