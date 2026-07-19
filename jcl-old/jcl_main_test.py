# -*- coding: utf-8 -*-
"""
Created on Sat Jun 12 13:52:10 2021

@author:
"""

import csv
# import json
import os
import re
import copy
# import sys
import threading
import time
import tkinter as tk
import tkinter.filedialog
import tkinter.messagebox
# import luadata
# import requests
# import ast
# from functools import wraps
import jcl_moretool
import jcl_subanalysis
import jcl_dataquery
import jcl_drawdata
import baizhan
import raiddbm


def file_Select_path():
    fileName = tkinter.filedialog.askopenfilename()
    if fileName == "":
        fileName = "请选择文件(以.jcl后缀的文件才可以分析)"
    label_my1["text"] = fileName


def file_Select_2path():
    fileNamelist = tkinter.filedialog.askopenfilenames(title='请选择需要合并的多个jcl文件')
    if not fileNamelist:
        label_my1["text"] = "请选择文件(以.jcl后缀的文件才可以分析)"
        return
    if len(fileNamelist) == 1:
        label_my1["text"] = fileNamelist[0]
    else:
        try:
            new_path = jcl_moretool.save_morefiletoone(fileNamelist)
            label_my1["text"] = new_path
        except Exception as t:
            label_my1["text"] = '多文件导入失败'
            print(t)


def file_Select_morepath():
    fileName = tkinter.filedialog.askopenfilenames(title='请选择需要依次分析的多个jcl文件')
    if fileName == "":
        label_my1["text"] = "请选择文件(以.jcl后缀的文件才可以分析)"
        return
    morefile_list = []
    for f in fileName:
        morefile_list.append(f)
    batch_analysis(morefile_list)


def file_Select_MYdatapath():
    global mydata_doc
    fileName = tkinter.filedialog.askdirectory().lower()
    if fileName:
        maybestr = fileName.split('/')[-1]
        if len(maybestr) >= 7:
            if maybestr[:7] != 'my#data':
                label_my2["text"] = "请选择MY#DATA文件夹"
                mydata_doc = False
            else:
                label_my2["text"] = '当前指定的目录 >>' + fileName
                mydata_doc = True
        else:
            label_my2["text"] = "请选择MY#DATA文件夹"
            mydata_doc = False


def file_Select_datapath():
    fileName = tkinter.filedialog.askdirectory()
    if fileName:
        if fileName[-8:] != "settings":
            label_my2["text"] = "请选择settings文件夹"
        else:
            jcl_dataquery.data_path = fileName
            label_my2["text"] = "指定settings目录成功"
            jcl_dataquery.local_file_get()


def outbosslines(num):  # normal
    path = label_my1["text"]
    if path[-3:] != "jcl":
        label_my4["text"] = "只有jcl后缀的文件才可以分析"
        return
    label_my4.configure(fg="#7CBEC4")
    if num == 1:
        main_process1(path)
    # elif num == 2:
    #     main_process1(path, 'special')
    elif num == 3:
        main_process1(path, 'All')


def outrescmd(longstr):  # all
    path = label_my1["text"]
    if path[-3:] != "jcl":
        label_my4["text"] = "只有jcl后缀的文件才可以分析"
        return
    label_my4.configure(fg="#7CBEC4")
    if longstr == 'baizhan':
        main_process_baizhan(path)
    elif longstr == 'dbm':
        main_process1(path, 'dbm')
    elif longstr == 'chart':
        main_process1(path, 'chart')


def read_jcl(path=''):
    try:
        if path:
            with open(path, 'r', encoding='gbk') as f:
                return f.readlines()
        else:
            with open(label_my1["text"], 'r', encoding='gbk') as f:
                return f.readlines()
    except:
        tk.messagebox.showinfo('提示', '文件读取失败，请检查：\n1.路径是否正确\n2.文件编码是否为ANSI/gbk')


def get_starttime(file):
    # 依次返回 逻辑帧、秒、毫秒
    for row in file:  # 默认，按照第一个进入战斗事件来确定时间
        row_ = row.split("\t")
        if row_[4] == '9':  # 找战斗状态事件
            if "true" in row_[-1]:  # 如果是进入战斗那就返回这个时间为开始时间
                return row_[1], row_[2], row_[3]
        # 如果循环完都没有找到那还是返回战斗记录的第一个时间
    print('没有找到进入战斗的时间')
    return file[0].split("\t")[1], file[0].split("\t")[2], file[0].split("\t")[3]


# @costtime
def get_combattime(time_, start_time):
    if len(time_) == 3:
        fps = int(time_[0]) - int(start_time[0])
        second = int(time_[1]) - int(start_time[1])
        mil = int(time_[2]) - int(start_time[2])
        if fps < 0:
            format_time = "-%s.%s" % (int((-fps * 0.0625) / 60),
                                      (int(-fps) * 0.0625) % 60
                                      )
        else:
            format_time = "%s.%s" % (int((fps * 0.0625) / 60),
                                     (int(fps) * 0.0625) % 60
                                     )
        return [format_time, fps, second, mil]
    else:
        return ['0', 0, 0, 0]


def out_file(path):
    global globalout_type
    filename = "output\\" + path.split("/")[-1].replace(".jcl", "") + time.strftime('%d%H%M%S') + "re.csv"
    return open(filename, "w", newline="", errors='ignore', encoding=globalout_type[outfile_type.get()]), filename


def out_file_raiddbm(path):
    global globalout_type
    filename = "output\\" + path.split("/")[-1].replace(".jcl", "") + time.strftime('%d%H%M%S') + "RAID.txt"
    return open(filename, "w", newline="", errors='ignore', encoding=globalout_type[outfile_type.get()]), filename


# def get_special_list():
#     global special_list_npc
#     global special_list_skill
#     global special_list_buff
#     path_list = 'special_list.csv'
#     if os.path.exists(path_list):
#         with open(path_list, 'r', encoding='gbk') as f:
#             tempcontent = csv.DictReader(f)
#             tab_temp = [row for row in tempcontent]
#         for row in tab_temp:
#             if row['npc']:
#                 special_list_npc.append(row['npc'])
#             if row['skill']:
#                 special_list_skill.append(row['skill'])
#             if row['buff']:
#                 special_list_buff.append(row['buff'])
#     print(special_list_npc)
#     print(special_list_skill)
#     print(special_list_buff)


# @costtime
# def format_lua(info):
#     return luadata.unserialize(info)


def luatopylist(long_str):
    new_list = []
    new_str = ''
    notin_str = True
    for single_str in long_str:
        if single_str in ['\n', '\t']:
            continue
        if single_str == '"':
            # 这里因为可能文本中有,号，所以需要加一个是否在 "“两个引号中的判断
            # 为了不显示"号 这里强制改成空
            single_str = ''
            if notin_str:
                notin_str = False
            else:
                notin_str = True
        if single_str == '{':
            continue
        if single_str == "}":
            continue
        if notin_str and single_str == ',':
            new_list.append(new_str)
            new_str = ''
            continue
        new_str += single_str
    new_list.append(new_str)
    return new_list


def luatopylist2(long_str):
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


def format_lua2(info):
    return luatopylist(info)


def format_lua3(info):
    return luatopylist2(info)


def format_info_all(event_type, all_info, strfps, type_=True):
    # res_temp = format_lua(all_info)
    if event_type == '21':
        res_temp = format_lua3(all_info)
    elif event_type == '13':  # buff结束时间 需要当前帧来计算时间
        res_temp = format_lua3(all_info)
        res_temp.append(strfps)
    else:
        res_temp = format_lua2(all_info)
    global now_list
    global current_life
    info = []
    life_num = ''
    bosslife(event_type, res_temp, jcl_subanalysis.npc_list)
    if event_type in ['21', '14', '13', '19', '6', '7', '9', '25']:
        for npc in now_list:
            life_num += '%.2f%%' % (int(current_life[npc]) / int(npc_alllife[npc]) * 100) + \
                        jcl_subanalysis.out_name(npc, jcl_subanalysis.all_name_list) + '|'
    res_info = sub_choose(event_type, res_temp, excludemod=type_)
    if not res_info: return False
    for blank in range(0, 16):
        if blank in res_info.keys():
            info.append(res_info[blank])
        elif blank == 12:
            info.append(life_num)
        else:
            info.append('')
    return info


def format_info_all2(event_type, all_info, strfps):
    if event_type == '21':
        res_temp = format_lua3(all_info)
    elif event_type == '13':  # buff结束时间 需要当前帧来计算时间
        res_temp = format_lua3(all_info)
        res_temp.append(strfps)
    else:
        res_temp = format_lua2(all_info)
    info = []
    life_num = ''
    bosslife(event_type, res_temp, jcl_subanalysis.npc_list)
    global now_list
    global current_life
    if event_type in ['21', '14', '13', '19', '6', '7', '9', '25']:
        for npc in now_list:
            life_num += '%.2f%%' % (int(current_life[npc]) / int(npc_alllife[npc]) * 100) + \
                        jcl_subanalysis.out_name(npc, jcl_subanalysis.all_name_list) + '|'
    res_info = sub_choose(event_type, res_temp)
    if not res_info: return False
    for blank in range(0, 16):
        if blank in res_info.keys():
            info.append(res_info[blank])
        elif blank == 12:
            info.append(life_num)
        else:
            info.append('')
    return info


def format_pos(event_type, all_info):
    res_temp = format_lua2(all_info)
    info = []
    res_info = sub_choose(event_type, res_temp)
    if not res_info: return False
    for blank in range(0, 16):
        if blank in res_info.keys():
            info.append(res_info[blank])
        else:
            info.append('')
    return info


def sub_choose(event_type, res_temp, excludemod=False):
    if event_type == '1':
        return jcl_subanalysis.sub_logtimerange(res_temp)  # '战斗开始和结束的时间，记录当前玩家区服数据',
    elif event_type == '2':
        return jcl_subanalysis.sub_playerin(res_temp)  # '玩家进入场景',
    elif event_type == '3':
        return jcl_subanalysis.sub_playerout(res_temp)  # '玩家离开场景',
    elif event_type == '4':
        return ''  # '玩家信息数据',
    elif event_type == '5':
        return jcl_subanalysis.sub_playerfighttype(res_temp)  # '玩家战斗状态改变',
    elif event_type == '6':
        return jcl_subanalysis.sub_npcin(res_temp, excludemod)  # 'NPC 进入场景',
    elif event_type == '7':
        return jcl_subanalysis.sub_npcout(res_temp, excludemod)  # 'NPC 离开场景',
    elif event_type == '8':
        return jcl_subanalysis.sub_npcinfo(res_temp, excludemod)  # 'NPC 信息数据',
    elif event_type == '9':
        return jcl_subanalysis.sub_npcfighttype(res_temp, excludemod)  # 'NPC 战斗状态改变',
    elif event_type == '10':
        return jcl_subanalysis.sub_doodadin(res_temp)  # '交互物件进入场景',
    elif event_type == '11':
        return jcl_subanalysis.sub_doodadout(res_temp)  # '交互物件离开场景',
    elif event_type == '12':
        return ''  # '交互物件信息数据',
    elif event_type == '13':
        return jcl_subanalysis.sub_buffupdate(res_temp, excludemod)  # 'BUFF 刷新',包含消失和获得
    elif event_type == '14':
        return jcl_subanalysis.sub_npcsay(res_temp)  # '角色喊话（仅记录NPC）',
    elif event_type == '15':
        return jcl_subanalysis.sub_syswarningbox(res_temp)  # '显示警告框',
    elif event_type == '16':
        return jcl_subanalysis.sub_raidplayeradd(res_temp)  # '团队添加成员',
    elif event_type == '17':
        return jcl_subanalysis.sub_playeronlinetype(res_temp)  # '团队成员在线状态改变',
    elif event_type == '18':
        return jcl_subanalysis.sub_syssaybox(res_temp)  # '系统消息',
    elif event_type == '19':
        return jcl_subanalysis.sub_skillcastlog(res_temp, excludemod)  # '技能施放日志', 指需要施法或引导的技能开始时间
    elif event_type == '20':
        # return jcl_subanalysis.sub_skillres(res_temp, excludemod)  # '技能施放结果日志', 仅记录log生成者自身
        return ''
    elif event_type == '21':
        return jcl_subanalysis.sub_skillnum(res_temp, excludemod)  # '技能最终产生的效果（生命值的变化）',
    elif event_type == '22':
        return jcl_subanalysis.sub_skillblock(res_temp, excludemod)  # '格挡日志',
    elif event_type == '23':
        return jcl_subanalysis.sub_skillimmune(res_temp, excludemod)  # '技能被屏蔽日志',
    elif event_type == '24':
        return jcl_subanalysis.sub_skillmiss(res_temp, excludemod)  # '技能未命中目标日志',
    elif event_type == '25':
        return jcl_subanalysis.sub_skillhit(res_temp, excludemod)  # '技能命中目标日志',
    elif event_type == '26':
        return jcl_subanalysis.sub_skilldodge(res_temp, excludemod)  # '技能被闪避日志',
    elif event_type == '27':
        return jcl_subanalysis.sub_skillheal(res_temp, excludemod)  # '普通治疗日志', 实际是生命移除/回复
    elif event_type == '28':
        return jcl_subanalysis.sub_death(res_temp)  # '死亡日志',
    elif event_type == '29':  # 单独处理了
        return jcl_subanalysis.sub_pos(res_temp)  # '位置',
    else:
        return ''


# def format_info_special(event_type, all_info, strfps):
#     global special_list_npc
#     global special_list_skill
#     global special_list_buff
#     if event_type == '21':
#         res_temp = format_lua3(all_info)
#         bosslife(event_type, res_temp, jcl_subanalysis.npc_list)
#     elif event_type == '13':  # buff结束时间 需要当前帧来计算时间
#         res_temp = format_lua3(all_info)
#         res_temp.append(strfps)
#     else:
#         res_temp = format_lua2(all_info)
#     if event_type in ['19', '20']:  # skill事件
#         if res_temp[1] not in special_list_skill:
#             return
#     elif event_type == '21':  # skill事件
#         if res_temp[4] not in special_list_skill:
#             return
#     elif event_type in ['22', '23', '24', '25', '26']:  # skill事件
#         if res_temp[3] not in special_list_skill:
#             return
#     elif event_type == "13":  # 13 buff获得或消失
#         if res_temp[4] not in special_list_buff:
#             return
#     elif event_type in ['6', '7']:  # 7 npc离开场景
#         if jcl_subanalysis.out_name(res_temp[0], jcl_subanalysis.npc_list) not in special_list_npc:
#             return
#     elif event_type in ['5', '9']:  # 9 战斗状态变化
#         if jcl_subanalysis.out_name(res_temp[0], jcl_subanalysis.npc_list) not in special_list_npc:
#             return
#     info = []
#     life_num = ''
#     global now_list
#     global current_life
#     if event_type in ['21', '14', '13', '19', '6', '7', '9', '25']:
#         for npc in now_list:
#             life_num += '%.2f%%' % (int(current_life[npc]) / int(npc_alllife[npc]) * 100) + \
#                         jcl_subanalysis.out_name(npc, jcl_subanalysis.all_name_list) + '|'
#     res_info = sub_choose(event_type, res_temp)
#     if not res_info: return False
#     for blank in range(0, 16):
#         if blank in res_info.keys():
#             info.append(res_info[blank])
#         elif blank == 12:
#             info.append(life_num)
#         else:
#             info.append('')
#     return info


def check_out(out_type_):
    exclude_list = []
    for k, v in out_type_.items():
        if not v:
            if k == 'config_skill':
                exclude_list += ['19', '20', '21', '22', '23', '24', '25', '26', '27']
            elif k == 'config_buff':
                exclude_list += ['13']
            elif k == 'config_say':
                exclude_list += ['14', '15', '18']
            elif k == 'config_npc':
                exclude_list += ['6', '7', '8']
            elif k == 'config_fightstate':
                exclude_list += ['5', '9']
            elif k == 'config_doodad':
                exclude_list += ['10', '11']
            elif k == 'config_casting':
                exclude_list += ['19', '20']
            elif k == 'config_death':
                exclude_list += ['28']
    return exclude_list


def bosslife(event_type, info_temp, npc_list):
    """
    用于计算npc的当前血量，直接修改全局变量 now_list（当前存在场上的npc列表） 和 current_life（npc血量字典）
    """
    global now_list
    global current_life
    global draw_npclist
    if event_type == '9':  # 当npc进入战斗后
        if info_temp[0] in npc_alllife.keys() and info_temp[0] not in now_list:
            if info_temp[1]:
                now_list.append(info_temp[0])
    elif event_type == '6':  # 或者是 进入场景
        if info_temp[0] in npc_alllife.keys() and info_temp[0] not in now_list:
            now_list.append(info_temp[0])
    elif event_type == '7':  # 当npc离开场景后移除 npc死亡无法触发离开战斗事件
        if info_temp[0] in now_list:
            now_list.remove(info_temp[0])
    # elif event_type == "25":  # 特定技能触发的回血
    #     if info_temp[3] in recover_list.keys():
    #         for id_ in npc_list.keys():  # 因为无法直接从模板id→id，所以遍历当前的npc_list反过来拿到id
    #             if npc_list[id_] in recover_list[info_temp[3]]:
    #                 current_life[id_] = int(current_life[id_]) \
    #                                     + int(int(npc_alllife[id_]) * float(recover_num[info_temp[3]]))
    elif event_type == "21":  # 获取伤害数值用于计算当前输出的血量
        #  以获取的最大血量为基础来计算，如果npc出现时的血量不满那么就不准
        if info_temp[1] in npc_alllife.keys():  # 被攻击的npc处于预设中
            current_life[info_temp[1]] = int(current_life[info_temp[1]]) - jcl_dataquery.getdamage(info_temp[-1])[0]
        if len(info_temp[1]) == 10:  # 将能够对目标造成100点以上伤害的npc视为可以被攻击的对象
            if jcl_dataquery.getdamage(info_temp[-1])[0] > 100:
                if info_temp[1] not in draw_npclist:
                    draw_npclist.append(info_temp[1])


def get_npc_life(path, npc_idtoid):
    with open(path, "r", encoding='gbk') as f:
        log = f.read()
    guize1 = re.compile(r"[9]\t{(\d+?),.*?,(\d+?),(\d+?),")  # 名称列表 [id] [当前血量] [最大血量]
    all_info = guize1.findall(log)
    all_npc_life = {}  # 这个表为 id ：名称 包含玩家与npc
    for nameid in npc_idtoid.keys():  # 先将是预设中的npc的npcid提取出来
        if npc_idtoid[nameid] in jcl_subanalysis.npc_config:
            all_npc_life[nameid] = '-1'  # 默认给-1点血量，用于初始化判定

    for info in all_info:  # 再遍历搜到的npc当前血量表
        if info[0] in all_npc_life.keys():
            if all_npc_life[info[0]] == '-1':  # 当没有被初始化才会赋值，避免多次进入战斗导致后面的血量顶掉了前面的血量
                if info[2] != '0':
                    all_npc_life[info[0]] = info[2]  # 这里取最大血量。取当前血量会有误差
    exclude_life = []
    for i in all_npc_life.keys():  # 如果还是 -1的血量，说明源数据有问题，直接不显示这个数据
        if all_npc_life[i] == '-1':
            exclude_life.append(i)
    for i in exclude_life:  # 没有被找到就删掉
        del all_npc_life[i]
    global npc_alllife
    global current_life
    npc_alllife, current_life = copy.deepcopy(all_npc_life), copy.deepcopy(all_npc_life)  # 复制2份分别用于总血量和当前血量计算
    print(npc_alllife)


def main_process1(path, type_='Normal'):
    start_b1['state'] = tk.DISABLED  # ban掉分析按钮 避免出现一些意料之中以及之外的情况
    start_b2['state'] = tk.DISABLED
    start_b3['state'] = tk.DISABLED
    start_b4['state'] = tk.DISABLED
    # if type_ == 'special':
    #     try:
    #         get_special_list()
    #     except:
    #         tk.messagebox.showinfo('提示', '文件读取失败，请检查：\n文件编码是否为ANSI/gbk')
    #         start_b1['state'] = tk.NORMAL
    #         start_b2['state'] = tk.NORMAL
    #         start_b3['state'] = tk.NORMAL
    #         start_b4['state'] = tk.NORMAL
    #         return
    jcl_dataquery.get_info_temp()
    jcl = read_jcl(path)  # 读取文件
    if jcl:
        global anonymous_mode
        start_time = get_starttime(jcl)  # 获取战斗开始时间，不是日志开始的时间
        namelist = jcl_dataquery.get_namelist(path, anonymous_mode)  # 获取名称列表 分为3个字典 id→名称 id→交互id id→模板id
        get_npc_life(path, namelist[2])
        savepath = baizhan.isbaizhanBoss(path, namelist[2], namelist[0])
        # out_pos, _ = out_file_pos(path)
        if type_ == 'dbm':
            out_f, _ = out_file_raiddbm(savepath)
            main_ = threading.Thread(target=DBM_record,
                                     kwargs={'jcl': jcl, 'namelist': namelist, 'start_time': start_time,
                                             'out_f': out_f, 'mod': 'Normal'})  # 遍历
        else:
            out_f, name_f = out_file(savepath)
            main_ = threading.Thread(target=main_bossline,
                                     kwargs={'jcl': jcl, 'namelist': namelist, 'start_time': start_time, 'out_f': out_f,
                                             'type_': type_, 'mod': 'Normal', 'name_f': name_f})  # 遍历
        main_.daemon = True
        main_.start()
    else:
        print('目标文件存在问题')
        start_b1['state'] = tk.NORMAL
        start_b2['state'] = tk.NORMAL
        start_b3['state'] = tk.NORMAL
        start_b4['state'] = tk.NORMAL


def main_process_baizhan(path):
    start_b1['state'] = tk.DISABLED  # ban掉分析按钮 避免出现一些意料之中以及之外的情况
    start_b2['state'] = tk.DISABLED
    start_b3['state'] = tk.DISABLED
    start_b4['state'] = tk.DISABLED
    jcl_dataquery.get_info_temp()
    label_my4["text"] = '统计数据中，请稍后'
    global anonymous_mode
    main_ = threading.Thread(target=baizhanres,
                             kwargs={'path': path, 'anonymous_mode': anonymous_mode})  # 遍历
    main_.daemon = True
    main_.start()


def auto_process3(path):  # 常规
    jcl = read_jcl(path)  # 读取文件
    if jcl:
        global anonymous_mode
        start_time = get_starttime(jcl)  # 获取战斗开始时间，不是日志开始的时间
        namelist = jcl_dataquery.get_namelist(path, anonymous_mode)  # 获取名称列表 分为4个字典 id→名称 id→交互id id→模板id id→归属id
        get_npc_life(path, namelist[2])
        savepath = baizhan.isbaizhanBoss(path, namelist[2], namelist[0])
        out_f, _ = out_file(savepath)
        main_bossline(jcl, namelist, start_time, out_f, type_=config_type[autoana_type.get()], mod='auto')
    else:
        print('目标文件异常')


def auto_process6(path):  # chart
    jcl = read_jcl(path)  # 读取文件
    if jcl:
        global anonymous_mode
        start_time = get_starttime(jcl)  # 获取战斗开始时间，不是日志开始的时间
        namelist = jcl_dataquery.get_namelist(path, anonymous_mode)  # 获取名称列表 分为4个字典 id→名称 id→交互id id→模板id id→归属id
        get_npc_life(path, namelist[2])
        savepath = baizhan.isbaizhanBoss(path, namelist[2], namelist[0])
        out_f, name_ = out_file(savepath)
        main_bossline(jcl, namelist, start_time, out_f, type_='chart', mod='auto', name_f=name_)
    else:
        print('目标文件异常')


def auto_process4(path):  # 百战
    global anonymous_mode
    label_my4["text"] = '统计数据中，请稍后'
    baizhanres(path, anonymous_mode)


def auto_process5(path):  # raid
    jcl = read_jcl(path)  # 读取文件
    if jcl:
        global anonymous_mode
        start_time = get_starttime(jcl)  # 获取战斗开始时间，不是日志开始的时间
        namelist = jcl_dataquery.get_namelist(path, anonymous_mode)  # 获取名称列表 分为4个字典 id→名称 id→交互id id→模板id id→归属id
        get_npc_life(path, namelist[2])
        savepath = baizhan.isbaizhanBoss(path, namelist[2], namelist[0])
        out_f, _ = out_file_raiddbm(savepath)
        DBM_record(jcl, namelist, start_time, out_f, mod='auto')
    else:
        print('目标文件异常')


# @costtime
def progress_ui(count, all_len):
    new_str = "当前整理数据中:%.1f %%" % ((count + 1) / all_len * 100)
    if new_str != label_my4["text"]:
        label_my4["text"] = new_str


# @costtime
def main_bossline(jcl, namelist, start_time, out_f, **config):
    ss_time = time.time()
    jcl_subanalysis.refreshnamelist(namelist)
    out_type_ = {  # 不使用全局变量中的值，避免分析会被实时影响，所以在开始分析同时复制一份按钮状态
        'config_skill': config_skill.get(),
        'config_buff': config_buff.get(),
        'config_say': config_say.get(),
        'config_npc': config_npc.get(),
        'config_fightstate': config_fightstate.get(),
        'config_doodad': config_doodad.get(),
        'config_casting': config_casting.get(),
        'config_death': config_death.get(),
    }
    out_exclude = check_out(out_type_)
    write_row = csv.writer(out_f, delimiter=',')
    log_date = jcl[0].split("\t")[2]
    title = ["时分秒", "帧数", "时间秒", "毫秒", "事件",
             "触发者", "目标", "ID", "level", "技能数值", "技能", "描述", "注释", "stack/cast", "action", "skilltype",
             "npcState",
             "触发者id", "目标id", 'skilllog', time.strftime('%Y-%m-%d %H.%M.%S', time.localtime(int(log_date)))]
    write_row.writerow(title)
    # if out_pos:
    #     write_row_pos = csv.writer(out_pos, delimiter=',')
    #     write_row_pos.writerow(title)
    global now_list
    now_list.clear()  # 清空当前npc列表
    all_len = len(jcl)
    last_res = []
    now_res = []
    player_count = 1
    can_write = False
    for index, row in enumerate(jcl):
        event_desc = row.split("\t")
        progress_ui(index, all_len)
        if config['type_'] != 'chart':
            if event_desc[4] in out_exclude: continue  # 根据勾选设置排除对应数据
        if event_desc[4] in ['4', '12']: continue  # 手动排除
        if config['type_'] == "Normal":  # 仅npc
            out_info = format_info_all(event_desc[4], event_desc[-1], event_desc[1])
        # elif config['type_'] == "special":
        #     out_info = format_info_special(event_desc[4], event_desc[-1], event_desc[1])
        else:  # 这里是所有
            out_info = format_info_all2(event_desc[4], event_desc[-1], event_desc[1])
        if out_info:
            now_res = get_combattime([event_desc[1], event_desc[2], event_desc[3]], start_time) + out_info
            if data_rmicon != 0 and config['type_'] != 'chart':  # 用于把技能名称后的#和图标id去掉的模式   chart必要不能去掉
                now_res[10] = now_res[10].split('#')[0] if '#' in now_res[10] else now_res[10]
        if last_res and out_info:
            if last_res[1] == now_res[1] and comparelist(out_info, last_res[4:]) and (str(out_info[5]) in ['', '0']):
                # 当上一行的时间(帧)与这次相同 并且内容也相同(并且没有数值) 那么将 目标的名称 合并到一起并继续下一行
                if len(now_res[18]) < 10 and now_res[18]:  # 玩家计数 默认1不显示
                    player_count += 1
                now_res[6] += '|' + last_res[6]
                now_res[18] += '|' + last_res[18]
                can_write = False
            else:
                can_write = True
        if out_info:
            if can_write:
                if player_count != 1:
                    last_res[6] = 'p%s.' % player_count + last_res[6]
                    player_count = 1
                write_row.writerow(last_res)
            last_res = now_res
    write_row.writerow(last_res)
    out_f.flush()
    out_f.close()
    del jcl
    jcl_dataquery.info_temp_save()
    if config['mod'] == 'Normal' and config['type_'] != 'chart':
        start_b1['state'] = tk.NORMAL
        start_b2['state'] = tk.NORMAL
        start_b3['state'] = tk.NORMAL
        start_b4['state'] = tk.NORMAL
    label_my4["text"] = '空闲'
    # print(jcl_dataquery.empty_buff)
    # print(jcl_dataquery.empty_skill)
    # print(jcl_dataquery.empty_doodad)
    print('数据处理总计用时', time.time() - ss_time)
    global draw_npclist
    if config['type_'] == 'chart':
        label_my4["text"] = '绘图数据整理中，请稍后，源数据越多，处理时间越长'
        # try:
        global globalout_type
        jcl_drawdata.draw_process(config['name_f'], namelist, globalout_type[outfile_type.get()], draw_npclist)
        label_my4["text"] = '空闲'
        # except Exception as tmp:
        #     print(tmp)
        #     label_my4["text"] = '绘图报错，请截图cmd界面给作者'
        if config['mod'] != 'auto':
            start_b1['state'] = tk.NORMAL
            start_b2['state'] = tk.NORMAL
            start_b3['state'] = tk.NORMAL
            start_b4['state'] = tk.NORMAL
    draw_npclist.clear()


def comparelist(list1, list2):
    for c in range(len(list1)):
        if c in [2, 12, 14]: continue
        if list1[c] != list2[c]:
            return False
    return True


def DBM_record(jcl, namelist, start_time, out_f, **config):
    ss_time = time.time()
    jcl_subanalysis.refreshnamelist(namelist)
    player_d = raiddbm.getplayerdict(namelist[0])
    for p in player_d.keys():  # 生成玩家的数据对象
        player_d[p] = raiddbm.pdata()
    raid_i = raiddbm.raidevent()  # 生成团队数据对象
    log_date = jcl[0].split("\t")[2]
    global now_list
    now_list.clear()  # 清空当前npc列表
    all_len = len(jcl)
    protect_list = {}  # 记录需要保护时间的防止重复输出的事件
    mark_tmp = ''  # 用于事件匹配的字符串
    mark_buff2 = ''  # 用于buff2次匹配的字符串
    for index, row in enumerate(jcl):
        event_desc = row.split("\t")
        progress_ui(index, all_len)
        if event_desc[4] in ['4', '12']: continue  # 手动排除
        out_info = format_info_all2(event_desc[4], event_desc[-1], event_desc[1])
        if out_info:
            now_res = get_combattime([event_desc[1], event_desc[2], event_desc[3]], start_time) + out_info
            _caster, _target = raiddbm.isplayer(now_res, namelist[-1])  # 返回玩家id，非玩家则为空
            if now_res[4] == 'skill':
                _, skill_type = now_res[15].split('.')
                if _caster and _caster in player_d.keys():  # 这里是玩家释放的
                    if '1' in skill_type or '3' in skill_type or '7' in skill_type:  # 1有效伤害  3伤害吸收  7反弹
                        if _caster == _target: continue  # 统计中将对自己的伤害过滤掉
                        player_d[_caster].record_num('damage', now_res[6], now_res[9])
                        raid_i.append_damage(now_res[6], now_res[9])
                    elif '2' in skill_type or '4' in skill_type or '8' in skill_type:  # 2有效治疗  4治疗吸收  8吸血
                        player_d[_caster].record_num('heal', now_res[6], now_res[9])
                    if now_res[13] == 'M':
                        player_d[_caster].record_dict('cast_lastR', now_res[0],
                                                      '%s#%s.%s' % (now_res[10], now_res[7], now_res[8]))
                if _target:  # 这里是玩家受到的
                    if _target in player_d.keys():
                        if '1' in skill_type or '7' in skill_type or '3' in skill_type:  # 1有效伤害 3伤害吸收 7反弹
                            player_d[_target].record_num('bedamage', now_res[5], now_res[9])
                            player_d[_target].record_dict('bedamage_lastR', now_res[0],
                                                          '%s#%s.%s@：%s' % (
                                                          now_res[10], now_res[7], now_res[8], now_res[19]))
                        elif '2' in skill_type or '4' in skill_type or '8' in skill_type:  # 2有效治疗  4治疗吸收  8吸血
                            player_d[_target].record_num('beheal', now_res[5], now_res[9])
                            player_d[_target].record_dict('beheal_lastR', now_res[0],
                                                          '%s#%s.%s@：%s' % (
                                                      now_res[10], now_res[7], now_res[8], now_res[19]))
            elif now_res[4] == 'death':
                _caster, _target = raiddbm.isplayer(now_res, namelist[-1])  # 返回玩家id，非玩家则为空
                if _caster:  # 这里是玩家重伤目标
                    pass
                elif _target and _target in player_d.keys():  # 这里是玩家被重伤
                    player_d[_target].record_dict('death_R', now_res[0], '\n%s → %s' % (
                        now_res[5], raiddbm.datatostr_death(player_d[_target].bedamage_lastR)))
                    raid_i.append_death(now_res[0], now_res[6], '\n%s → %s' % (
                        now_res[5], raiddbm.datatostr_death(player_d[_target].bedamage_lastR)))
            # 这里是boss技能统计
            if now_res[4] in ['cast_s', 'skill', 'skill_end']:
                mark_tmp = '%s-%s.0' % (now_res[4], now_res[7])
            elif now_res[4] == 'buff':
                mark_tmp = '%s_%s-%s.%s' % (now_res[4], now_res[14], now_res[7], now_res[8])
                mark_buff2 = '%s_%s-%s.0' % (now_res[4], now_res[14], now_res[7])
            elif now_res[4] in ['npc_in', 'npc_out']:
                mark_tmp = '%s-%s' % (now_res[4], now_res[7])
            elif now_res[4] in ['sys_msg']:
                mark_tmp = '%s-%s' % (now_res[4], now_res[5])
            elif now_res[4] in ['say', 'sys_box']:
                # 这里将喊话以及系统提示无条件记录
                raid_i.append_bossskill(now_res[0], now_res[3], now_res[4] + ' : ' + now_res[5])
            else:
                continue
            if mark_tmp in raiddbm.raidskill.keys():
                if raiddbm.raidskill[mark_tmp][1]:
                    if mark_tmp in protect_list.keys():
                        # 当这个触发的事件处于保护时间内，那么就略过
                        if int(now_res[3]) - protect_list[mark_tmp] < raiddbm.raidskill[mark_tmp][1] * 1000:
                            continue
                        # 超过了这个时间首次触发时，重新更改触发时间
                        if int(now_res[3]) - protect_list[mark_tmp] > raiddbm.raidskill[mark_tmp][1] * 1000:
                            protect_list[mark_tmp] = int(now_res[3])
                    else:
                        protect_list[mark_tmp] = int(now_res[3])  # 记录 事件：首次发生的时间毫秒
                raid_i.append_bossskill(now_res[0], now_res[3], raiddbm.raidskill[mark_tmp][0],
                                        '%s → %s %s' % (now_res[5], now_res[6],now_res[18]))
            if mark_buff2:
                if mark_buff2 in raiddbm.raidskill.keys():
                    if raiddbm.raidskill[mark_buff2][1]:
                        if mark_buff2 in protect_list.keys():
                            # 当这个触发的事件处于保护时间内，那么就略过
                            if int(now_res[3]) - protect_list[mark_buff2] < raiddbm.raidskill[mark_buff2][1] * 1000:
                                continue
                            # 超过了这个时间首次触发时，重新更改触发时间
                            if int(now_res[3]) - protect_list[mark_buff2] > raiddbm.raidskill[mark_buff2][1] * 1000:
                                protect_list[mark_buff2] = int(now_res[3])
                        else:
                            protect_list[mark_buff2] = int(now_res[3])  # 记录 事件：首次发生的时间毫秒
                    raid_i.append_bossskill(now_res[0], now_res[3], raiddbm.raidskill[mark_buff2][0],
                                            '%s → %s %s' % (now_res[5], now_res[6],now_res[18]))
                mark_buff2 = ''

    del jcl
    jcl_dataquery.info_temp_save()
    res = [time.strftime('%Y-%m-%d %H.%M.%S', time.localtime(int(log_date)))]
    res += raid_i.print_list()
    for p in player_d.keys():
        res += [namelist[0].get(p)] + player_d[p].print_list() + ['-' * 20]
    out_f.writelines('\n'.join(res))
    out_f.flush()
    out_f.close()
    del player_d
    del raid_i
    label_my4["text"] = '空闲'
    if config['mod'] == 'Normal':
        start_b1['state'] = tk.NORMAL
        start_b2['state'] = tk.NORMAL
        start_b3['state'] = tk.NORMAL
        start_b4['state'] = tk.NORMAL
    # print(jcl_dataquery.empty_buff)
    # print(jcl_dataquery.empty_skill)
    # print(jcl_dataquery.empty_doodad)
    print('数据处理总计用时', time.time() - ss_time)


def baizhanres(path, anonymous_mode):
    namelist = jcl_dataquery.get_namelist(path, anonymous_mode)  # 获取名称列表 分为4个字典 id→名称 id→交互id id→模板id id→归属id
    resdict, now_time, player_jipo = baizhan.step(path, namelist, anonymous_mode)
    total_dps = 0
    total_heal = 0
    total_baizhan = 0
    total_pozhan = 0
    total_jinshendaji = 0
    total_nailidaji = 0
    total_jinshenhuifu = 0
    total_nailihuifu = 0
    draw_row = {}
    for i in resdict.values():
        total_dps += i['总伤害']
        total_heal += i['总治疗']
        total_baizhan += i['百战技能伤害']
        total_pozhan += i['破绽伤害']
        total_jinshendaji += i['精神打击']
        total_nailidaji += i['耐力打击']
        total_jinshenhuifu += i['精神回复']
        total_nailihuifu += i['耐力回复']
    if total_baizhan == 0 and total_jinshendaji == 0 and total_nailidaji == 0 and total_pozhan == 0:
        print('没有找到百战相关数据，所生成log可能为空')
    total_jinnai = total_jinshenhuifu + total_nailihuifu
    total_jinnai = total_jinnai if total_jinnai != 0 else 1
    total_dps = total_dps if total_dps != 0 else 1
    total_heal = total_heal if total_heal != 0 else 1
    total_pozhan = total_pozhan if total_pozhan != 0 else 1
    total_baizhan = total_baizhan if total_baizhan != 0 else 1
    total_jinshendaji = total_jinshendaji if total_jinshendaji != 0 else 1
    total_nailidaji = total_nailidaji if total_nailidaji != 0 else 1
    total_jinshenhuifu = total_jinshenhuifu if total_jinshenhuifu != 0 else 1
    total_nailihuifu = total_nailihuifu if total_nailihuifu != 0 else 1
    draw_row['总计'] = [
        '战斗时间（分.秒）：%s' % now_time,
        '团队总伤害：%s，百战技能（%.2f%%），击破破绽（%.2f%%)' % (
            baizhan.outnum(total_dps), total_baizhan / total_dps * 100, total_pozhan / total_dps * 100),
        '精神回复%s （%.1f%%/%.1f%%） %s耐力回复' % (
            total_jinshenhuifu, total_jinshenhuifu / total_jinnai * 100, total_nailihuifu / total_jinnai * 100,
            total_nailihuifu),
    ]
    player_num = 0
    draw_row2 = []
    for p, i in resdict.items():
        if i['总伤害'] > total_dps * 0.01 or i['总治疗'] > total_heal * 0.01:
            player_num += 1
            draw_row[p] = []
            draw_row[p].append('总伤害%s（%.2f%%）' % (baizhan.outnum(i['总伤害']), i['总伤害'] / total_dps * 100))
            draw_row[p].append('击破破绽%s（%.2f%%，%s次）' %
                               (baizhan.outnum(i['破绽伤害']), i['破绽伤害'] / total_pozhan * 100, i['击破次数']))
            draw_row[p].append('有效治疗%s（%.2f%%）' % (baizhan.outnum(i['总治疗']), i['总治疗'] / total_heal * 100))
            draw_row[p].append('精神打击%s（%.2f%%）' % (i['精神打击'], i['精神打击'] / total_jinshendaji * 100))
            draw_row[p].append('耐力打击%s（%.2f%%）' % (i['耐力打击'], i['耐力打击'] / total_nailidaji * 100))
            draw_row[p].append('精神回复%s（%.2f%%）' % (i['精神回复'], i['精神回复'] / total_jinshenhuifu * 100))
            draw_row[p].append('耐力回复%s（%.2f%%）' % (i['耐力回复'], i['耐力回复'] / total_nailihuifu * 100))
            for s in i['百战技能'].keys():
                if s in i['百战技能详情'].keys():
                    if listonly1(i['百战技能详情'][s]):
                        # 只有1个或 0个数据不为0 那么不存在混合属性问题 直接写
                        temp_str = '0'
                        for ii in i['百战技能详情'][s]:
                            if type(ii) == int and ii != 0:
                                temp_str = str(ii)
                        draw_row[p].append(s + i['百战技能'][s] + '重(%s%s)' % (temp_str, i['百战技能详情'][s][-1]))
                    else:
                        # 存在多个属性 需要分开写
                        draw_row[p].append(s + i['百战技能'][s] + '重(精打%s耐打%s精回%s耐回%s)' %
                                           (i['百战技能详情'][s][0], i['百战技能详情'][s][1], i['百战技能详情'][s][2],
                                            i['百战技能详情'][s][3]))
            if p in player_jipo.keys():
                draw_row2.append('-' * 20)
                draw_row2.append(p)
                if player_jipo[p]:
                    for s in player_jipo[p].values():
                        draw_row2.append(str(s))
    draw_row['总计'].append('有效参与人数：%s' % player_num)
    longstr = []
    for r, d in draw_row.items():
        longstr.append('-' * 20)
        longstr.append(r)
        num = 0
        row = ''
        for l in d:
            num += 1
            row += l + ' '
            if num == 7:
                longstr.append(row)
                row = ''
        longstr.append(row)

    longstr += draw_row2
    savepath = baizhan.isbaizhanBoss(path, namelist[2], namelist[0])
    file_name = savepath.split('/')[-1].replace('.jcl', '-时长%s.txt' % now_time)
    if os.path.exists('output/' + file_name):
        print('存在重名文件 %s , 即将覆盖' % file_name)
    else:
        print('文件保存在当前目录：output/%s' % file_name)
    with open('output/' + file_name, 'w', encoding='utf-8') as f:
        for i in longstr:
            f.write(i + '\n')
    global autoAnalysis_task
    if not autoAnalysis_task:
        start_b1['state'] = tk.NORMAL
        start_b2['state'] = tk.NORMAL
        start_b3['state'] = tk.NORMAL
        start_b4['state'] = tk.NORMAL
    label_my4["text"] = '空闲'
    jcl_dataquery.info_temp_save()


def listonly1(longlist):
    count = 0
    for i in longlist:
        if type(i) != int: continue
        if i != 0:
            count += 1
    if count == 1 or count == 0:
        return True
    else:
        return False


def autoAnalysis():
    target_path = label_my2['text'].split('>>')[-1].lower()
    global autoAnalysis_task
    global mydata_doc
    if not mydata_doc:
        label_my2['text'] = '必须指定MY#DATA位置才可以开启实时分析'
        autoAnalysis_task = False
        return
    print(target_path)
    autoAnalysis_task = True
    main_autoAnalysi = threading.Thread(target=Analysis_loop, args=(target_path, 'pt'))
    main_autoAnalysi.daemon = True
    main_autoAnalysi.start()
    start_b1['state'] = tk.DISABLED
    start_b2['state'] = tk.DISABLED  # ban掉分析按钮 避免出现一些意料之中以及之外的情况
    start_b3['state'] = tk.DISABLED
    start_b4['state'] = tk.DISABLED


def autoAnalysis_chart():
    target_path = label_my2['text'].split('>>')[-1].lower()
    global autoAnalysis_task
    global mydata_doc
    if not mydata_doc:
        label_my2['text'] = '必须指定MY#DATA位置才可以开启实时分析'
        autoAnalysis_task = False
        return
    print(target_path)
    autoAnalysis_task = True
    main_autoAnalysi = threading.Thread(target=Analysis_loop, args=(target_path, 'chart'))
    main_autoAnalysi.daemon = True
    main_autoAnalysi.start()
    start_b1['state'] = tk.DISABLED
    start_b2['state'] = tk.DISABLED  # ban掉分析按钮 避免出现一些意料之中以及之外的情况
    start_b3['state'] = tk.DISABLED
    start_b4['state'] = tk.DISABLED


def autoAnalysis_baizhan():
    target_path = label_my2['text'].split('>>')[-1].lower()
    global autoAnalysis_task
    global mydata_doc
    if not mydata_doc:
        label_my2['text'] = '必须指定MY#DATA位置才可以开启实时分析'
        autoAnalysis_task = False
        return
    print(target_path)
    autoAnalysis_task = True
    main_autoAnalysi = threading.Thread(target=Analysis_loop, args=(target_path, 'bz'))
    main_autoAnalysi.daemon = True
    main_autoAnalysi.start()
    start_b1['state'] = tk.DISABLED
    start_b2['state'] = tk.DISABLED  # ban掉分析按钮 避免出现一些意料之中以及之外的情况
    start_b3['state'] = tk.DISABLED
    start_b4['state'] = tk.DISABLED


def autoAnalysis_raid():
    target_path = label_my2['text'].split('>>')[-1].lower()
    global autoAnalysis_task
    global mydata_doc
    if not mydata_doc:
        label_my2['text'] = '必须指定MY#DATA位置才可以开启实时分析'
        autoAnalysis_task = False
        return
    print(target_path)
    autoAnalysis_task = True
    main_autoAnalysi = threading.Thread(target=Analysis_loop, args=(target_path, 'raid'))
    main_autoAnalysi.daemon = True
    main_autoAnalysi.start()
    start_b1['state'] = tk.DISABLED
    start_b2['state'] = tk.DISABLED  # ban掉分析按钮 避免出现一些意料之中以及之外的情况
    start_b3['state'] = tk.DISABLED
    start_b4['state'] = tk.DISABLED


def Analysis_loop(path, atype='pt'):
    if not path:
        return
    global autoAnalysis_task
    new_file = False
    jcl_dataquery.get_info_temp()
    while autoAnalysis_task:
        label_my2['text'] = '当前没有任务，等待中'
        time.sleep(1)
        filename, res = jcl_moretool.check_fileinrange(path)
        if res:
            if res == 'err':
                print('线程结束')
                break
            else:
                if jcl_moretool.check_filenot0(res):
                    new_file = jcl_moretool.check_nofile(filename)
        if new_file:
            time.sleep(1)
            label_my2['text'] = '当前分析文件为：' + filename
            if atype == 'pt':
                auto_process3(res)
            elif atype == 'raid':
                auto_process5(res)
            elif atype == 'chart':
                auto_process6(res)
            else:
                auto_process4(res)
            new_file = False
    label_my2['text'] = ''
    start_b1['state'] = tk.NORMAL
    start_b2['state'] = tk.NORMAL
    start_b3['state'] = tk.NORMAL
    start_b4['state'] = tk.NORMAL


def closeauto():
    global autoAnalysis_task
    autoAnalysis_task = False


def closebatchana():
    global batchana_switch
    label_my2["text"] = "多任务分析等待当前任务结束后关闭"
    batchana_switch = False


def batch_analysis(morefile_list):
    if morefile_list:
        start_b1['state'] = tk.DISABLED
        start_b2['state'] = tk.DISABLED  # ban掉分析按钮 避免出现一些意料之中以及之外的情况
        start_b3['state'] = tk.DISABLED
        start_b4['state'] = tk.DISABLED
        global batchana_switch
        batchana_switch = True
        main_autoAnalysi = threading.Thread(target=batch_analysis_loop, args=(morefile_list,))
        main_autoAnalysi.daemon = True
        main_autoAnalysi.start()
    else:
        pass


def batch_analysis_loop(pathlist):
    global batchana_switch
    global anonymous_mode
    for path in pathlist:
        if batchana_switch:
            jcl_dataquery.get_info_temp()
            jcl = read_jcl(path)  # 读取文件
            if jcl:
                start_time = get_starttime(jcl)  # 获取战斗开始时间，不是日志开始的时间
                namelist = jcl_dataquery.get_namelist(path, anonymous_mode)  # 获取名称列表 分为4个字典 id→名称 id→交互id id→模板id
                get_npc_life(path, namelist[2])
                savepath = baizhan.isbaizhanBoss(path, namelist[2], namelist[0])
                out_f, _ = out_file(savepath)
                main_bossline(jcl, namelist, start_time, out_f, type_=config_type[batchana_type.get()],
                              mod='auto')
            else:
                print('目标文件异常%s' % path)
    start_b1['state'] = tk.NORMAL
    start_b2['state'] = tk.NORMAL
    start_b3['state'] = tk.NORMAL
    start_b4['state'] = tk.NORMAL
    label_my2["text"] = ''


def setconfig():
    # 自动分析的输出类型
    if jcl_dataquery.autotype == 'All':
        autoana_type.set(1)
    elif jcl_dataquery.autotype == 'Normal':
        autoana_type.set(2)
    else:
        autoana_type.set(1)
    # 多任务分析的输出类型
    if jcl_dataquery.batchanatype == 'All':
        batchana_type.set(1)
    elif jcl_dataquery.batchanatype == 'Normal':
        batchana_type.set(2)
    else:
        batchana_type.set(1)
    # 输出csv的编码
    if jcl_dataquery.out_encoding == 'gbk':
        outfile_type.set(1)
    elif jcl_dataquery.out_encoding == 'utf-8':
        outfile_type.set(2)
    else:
        outfile_type.set(1)


def saveconfig():
    if os.path.exists('config.txt'):
        with open('config.txt', 'r', encoding='gbk') as f:
            config_ = f.readlines()
        if len(config_) < 15:  # 这里预处理一下config_的行数，如果不够会导致下面+1报错，所以直接加满保险
            while len(config_) <= 15:
                config_.append('\n')
        for count in range(len(config_)):
            longstr = config_[count].replace('\n', '')
            if longstr == '[path]':
                config_[count + 1] = jcl_dataquery.data_path + '\n'
            if longstr == '[输出文件的编码]':
                config_[count + 1] = globalout_type[outfile_type.get()] + '\n'
            if longstr == '[实时分析的类型]':
                config_[count + 1] = config_type[autoana_type.get()] + '\n'
            if longstr == '[多文件分析的类型]':
                config_[count + 1] = config_type[batchana_type.get()] + '\n'
        with open('config.txt', 'w', encoding='gbk') as f:
            f.writelines(config_)
        label_my2["text"] = "保存设置成功"
    else:
        print('没有找到local_setting.txt文件')


def readraidconfig():
    try:
        raiddbm.getraidskill()
    except UnicodeDecodeError:
        raiddbm.getraidskill(encoding='gbk')
    except Exception:
        print('raid配置文件读取失败')


def changeonline():
    if online.get():
        jcl_dataquery.onlinetype = False
    else:
        jcl_dataquery.onlinetype = True
        jcl_dataquery.empty_buff.clear()
        jcl_dataquery.empty_skill.clear()
        jcl_dataquery.empty_doodad.clear()


def anonymous_on():
    global anonymous_mode
    if anonymous.get():
        anonymous_mode = True
        print('匿名模式开启')
    else:
        anonymous_mode = False
        print('匿名模式关闭')


def rmicon_on():
    global data_rmicon
    if rmicon_botton.get():
        data_rmicon = 1
    else:
        data_rmicon = 0


def data_type():
    if dataver_botton.get():
        jcl_dataquery.data_version_type = 1
    else:
        jcl_dataquery.data_version_type = 0
    print(jcl_dataquery.data_version_type)


recover_list = {
    '28049': ['107110']  # 灵虫反哺回血给boss本体
}
recover_num = {
    '28049': '0.1'  # 灵虫反哺回血给boss本体
}

if __name__ == "__main__":
    MY_gui = tk.Tk()
    MY_gui.title("JCL分析器")
    MY_gui.geometry("600x170")
    MY_gui.resizable(width=False, height=False)
    label_my1 = tk.Label(MY_gui, text="请选择文件(以.jcl后缀的文件才可以分析)", wraplength=450)
    label_my2 = tk.Label(MY_gui, text="", wraplength=1000)
    label_my4 = tk.Label(MY_gui, text="空闲", wraplength=450)
    config_skill = tk.IntVar()
    config_casting = tk.IntVar()
    config_buff = tk.IntVar()
    config_say = tk.IntVar()
    config_npc = tk.IntVar()
    config_fightstate = tk.IntVar()
    config_doodad = tk.IntVar()
    config_death = tk.IntVar()
    b1 = tk.Checkbutton(MY_gui, text='技能', variable=config_skill, onvalue=1, offvalue=0)
    b2 = tk.Checkbutton(MY_gui, text='buff', variable=config_buff, onvalue=1, offvalue=0)
    b3 = tk.Checkbutton(MY_gui, text='喊话', variable=config_say, onvalue=1, offvalue=0)
    b4 = tk.Checkbutton(MY_gui, text='npc进出', variable=config_npc, onvalue=1, offvalue=0)
    b5 = tk.Checkbutton(MY_gui, text='战斗状态', variable=config_fightstate, onvalue=1, offvalue=0)
    b6 = tk.Checkbutton(MY_gui, text='交互物件', variable=config_doodad, onvalue=1, offvalue=0)
    b7 = tk.Checkbutton(MY_gui, text='施法', variable=config_casting, onvalue=1, offvalue=0)
    b8 = tk.Checkbutton(MY_gui, text='重伤', variable=config_death, onvalue=1, offvalue=0)
    b1.place(x=120, y=140)
    b7.place(x=170, y=140)
    b2.place(x=220, y=140)
    b3.place(x=270, y=140)
    b4.place(x=320, y=140)
    b5.place(x=390, y=140)
    b6.place(x=465, y=140)
    b8.place(x=540, y=140)
    for b in [b1, b2, b3, b4, b5, b6, b7, b8]:
        b.select()
    tk.Button(MY_gui, text="选择文件", command=file_Select_path, width=13, height=2).place(x=0, y=20)
    tk.Button(MY_gui, text="", command=file_Select_2path, width=1, height=2).place(x=100, y=20)
    start_b1 = tk.Button(MY_gui, text="输出(仅npc)", command=lambda: outbosslines(1), width=10, height=1)
    start_b2 = tk.Button(MY_gui, text="图表概览", command=lambda: outrescmd('chart'), width=15, height=1)
    start_b3 = tk.Button(MY_gui, text="输出(所有信息)", command=lambda: outbosslines(3), width=15, height=1)
    start_b4 = tk.Button(MY_gui, text="百战", command=lambda: outrescmd('baizhan'), width=4, height=1)
    start_b1.place(x=0, y=70)
    start_b2.place(x=0, y=135)
    start_b3.place(x=0, y=100)
    start_b4.place(x=80, y=70)
    label_my1.place(x=120, y=30)
    label_my2.place(x=2, y=0)
    label_my4.place(x=120, y=85)
    # --------------------
    menu_all = tk.Menu(MY_gui)
    menu0 = tk.Menu(menu_all, tearoff=0)
    menu_sub0 = tk.Menu(menu_all, tearoff=0)
    menu_sub1 = tk.Menu(menu_all, tearoff=0)
    menu_sub2 = tk.Menu(menu_all, tearoff=0)
    autoana_type = tk.IntVar()
    menu_sub0.add_radiobutton(label='输出所有信息', variable=autoana_type, value=1)
    menu_sub0.add_radiobutton(label='仅输出npc相关信息', variable=autoana_type, value=2)
    batchana_type = tk.IntVar()
    menu_sub1.add_radiobutton(label='输出所有信息', variable=batchana_type, value=1)
    menu_sub1.add_radiobutton(label='仅输出npc相关信息', variable=batchana_type, value=2)
    outfile_type = tk.IntVar()
    menu_sub2.add_radiobutton(label='gbk', variable=outfile_type, value=1)
    menu_sub2.add_radiobutton(label='utf-8', variable=outfile_type, value=2)
    menu0.add_command(label='指定setting目录', command=file_Select_datapath)
    # menu0.add_separator()
    # menu0.add_command(label='指定id分析(special)，请先选择文件', command=lambda: outbosslines(2))
    menu0.add_separator()
    menu0.add_command(label='多任务分析', command=file_Select_morepath)
    menu0.add_cascade(label='多任务默认分析类型', menu=menu_sub1)
    menu0.add_command(label='中断多任务分析(等待当前分析结束)', command=closebatchana)
    menu0.add_separator()
    menu0.add_cascade(label='实时分析默认分析类型', menu=menu_sub0)
    menu0.add_separator()
    menu0.add_cascade(label='输出文件(.csv)的编码', menu=menu_sub2)
    menu0.add_separator()
    menu0.add_command(label='保存以上设置（否则不会自动保存）', command=saveconfig)
    # 匿名模式
    anonymous = tk.IntVar()
    menu0.add_checkbutton(label='匿名模式', variable=anonymous, command=anonymous_on)
    rmicon_botton = tk.IntVar()
    menu0.add_checkbutton(label='不输出图标id', variable=rmicon_botton, command=rmicon_on)
    dataver_botton = tk.IntVar()
    menu0.add_checkbutton(label='在线/本地数据切换为缘起', variable=dataver_botton, command=data_type)
    menu0.add_separator()
    menu0.add_command(label='清空缓存中为空的数据', command=jcl_dataquery.temp_0clear)
    menu0.add_command(label='重新获取缓存中为描述为空的数据（在线获取数据耗时很长）', command=jcl_dataquery.checkdatanot0)
    menu0.add_separator()
    menu0.add_command(label='退出', command=MY_gui.destroy)
    menu1 = tk.Menu(menu_all, tearoff=0)
    menu1.add_command(label='指定MY#DATA的路径', command=file_Select_MYdatapath)
    menu1.add_command(label='开启实时分析(仅数据，请在当前分区留出足够的硬盘空间)', command=autoAnalysis)
    menu1.add_command(label='开启实时分析(图表概览)', command=autoAnalysis_chart)
    menu1.add_command(label='开启实时分析(百战)', command=autoAnalysis_baizhan)
    menu1.add_command(label='开启实时分析(raid)', command=autoAnalysis_raid)
    menu1.add_separator()
    menu1.add_command(label='关闭实时分析(等待当前分析结束)', command=closeauto)
    menu1.add_separator()
    online = tk.IntVar()
    menu1.add_checkbutton(label='开启离线模式', variable=online, command=changeonline)
    menu1.add_command(label='获取raid模式信息', command=lambda: outrescmd('dbm'))
    menu1.add_command(label='重新读取raid配置', command=readraidconfig)
    # menu1.add_command(label='test', command=print3)
    menu_all.add_cascade(label='设置', menu=menu0)
    menu_all.add_cascade(label='工具', menu=menu1)
    # menu_all.add_cascade(label='实时分析', menu=menu2)
    # menu_all.add_cascade(label='绘图设置', menu=menu2)
    # menu_all.add_cascade(label='离线模式', menu=menu2)
    MY_gui.config(menu=menu_all)
    # ---------------------
    npc_alllife = {}
    current_life = {}
    # 本地数据路径读取
    try:
        jcl_dataquery.config_read()
        jcl_dataquery.local_file_get()
    except Exception:
        print('本地配置文件读取失败')
    setconfig()
    config_type = {
        1: 'All',
        2: 'Normal',
    }
    globalout_type = {
        1: 'gbk',
        2: 'utf-8',
    }
    data_rmicon = 0  # 用来控制返回的id是否携带#和对应图片id
    # 排除列表读取
    try:
        jcl_subanalysis.local_excludelist_get()  # 全局排除
        baizhan.local_baizhan_excludelist_get()  # 仅百战技能等级判断排除
        jcl_subanalysis.local_excludelistskill_get()  # 额外排除  专门用于判断母技能
    except Exception:
        print('本地排除文件列表读取失败')
    jcl_drawdata.getchartdataconfig()
    readraidconfig()
    # 用来指定输出数据
    special_list_npc = []
    special_list_skill = []
    special_list_buff = []
    # 缓存
    now_list = []  # 用于npc气血计算，每次数据处理前需要清空
    draw_npclist = []  # 记录可以被攻击的npc，可以用于排除 同名 的多个不相关npc
    os.makedirs('output\\', exist_ok=True)
    # 文件读取编码

    # 实时分析开关
    autoAnalysis_task = False
    mydata_doc = False
    # 多任务分析开关
    batchana_switch = True
    # 匿名模式开关
    anonymous_mode = False
    # raid_i = raiddbm.raidevent()
    MY_gui.mainloop()

#
