# -*- coding: utf-8 -*-
import jcl_main_test as jx3
import luadata


def time_record(index, time_t, time_list):
    range_time = int(time_list[-1]) - int(time_list[0])
    if range_time > 5 * 1000:
        del time_list[0]
    time_list.append(time_t)


def out_name(id_, list_):
    id_ = str(id_)
    if id_ in list_.keys():
        if str(list_[id_]) == '':
            return id_
        else:
            return str(list_[id_])
    else:
        return id_


def format_timelist(row_list, jcl):
    """
    将行列表转化为 5秒间隔内的 行列表总集合
    """
    new_list = []
    last_time = 0
    last_row = 0
    for r in row_list:
        _, _, _, time_t, _, _ = jcl[r].split("\t")
        now_time = int(time_t)
        if last_time == 0:  # 跳过第一个
            last_time = int(time_t)
            last_row = r
            continue
        if now_time - last_time > 5 * 1000:
            new_list.append((last_row, last_row))
        else:
            new_list.append((last_row, r))
        last_row = r
        last_time = now_time
    res_list = []
    last_row = []
    temp_list = []
    for now_row in new_list:
        if not last_row:
            last_row = now_row
            temp_list = now_row
            continue
        if now_row[0] == last_row[1]:
            temp_list = [temp_list[0], now_row[1]]
            last_row = temp_list
        else:
            res_list.append(list(temp_list))
            temp_list = now_row
            last_row = now_row
    res_list.append(list(temp_list))
    return res_list


def test_main(path, t_event, t_id):
    """
    根据 t_event事件类型 和 t_id 技能id/描述 从jcl中获取到对应事件行数，再通过关键字输出前后5秒内的所有信息
    """
    jx3.local_file_get()  # 本地获取数据
    jcl = jx3.read_jcl(path)  # 读取文件
    # t_caster = '1000000'
    # t_target = '2000000'
    search_type = 1
    row_list = []
    for index, row in enumerate(jcl):
        all_desc = row.split("\t")
        s_event = all_desc[4]
        if s_event == t_event:
            if s_event == '21':
                info_temp = luadata.unserialize(all_desc[-1])
                s_id = '%s.%s' % (info_temp[4], info_temp[5])
                # s_caster = info_temp[0]
                # s_target = info_temp[1]
            elif s_event == '19':
                info_temp = luadata.unserialize(all_desc[-1])
                s_id = '%s.%s' % (info_temp[1], info_temp[2])
                # s_caster = info_temp[0]
                # s_target = ''
            # if search_type == 0:  # 释放者 目标 技能 全匹配
            #     if s_caster == t_caster and s_target == t_target and s_id == t_id:
            #         row_list.append(index)
            if search_type == 1:  # 仅 技能 匹配
                if s_id == t_id:
                    row_list.append(index)
            # elif search_type == 2:  # 技能 和 目标 匹配
            #     if s_id == t_id and s_target == t_target:
            #         row_list.append(index)

    # print(row_list)
    res1 = format_timelist(row_list, jcl)
    print(res1)
    print('查询片段：', end='')
    choose = int(input())
    if choose < len(res1):
        print_res(res1, jcl, path, choose)


def print_res(res, jcl, path, choose, morerow=20):
    """
    从一个 元组列表（a,b） 返回jcl对应行数(a,b + morerow ) 内的所有数据
    存在关键字过滤
    """
    all_name_list, doodad_idtomodid, npc_list = jx3.get_namelist(path)  # 获取名称列表 分为3个字典 id→名称 id→交互id id→模板id
    _, _, start_time = jx3.get_starttime(jcl)  # 获取战斗开始时间，不是日志开始的时间
    for row in range(res[choose][0], res[choose][1] + 1 + morerow):
        all_desc = jcl[row].split("\t")
        s_time = all_desc[3]  # 毫秒
        s_event = all_desc[4]
        out_res = ''
        s_skill = ['']
        if s_event == '21':
            info_temp = luadata.unserialize(all_desc[-1])
            s_target = info_temp[1]
            s_skill = jx3.get_info(info_temp[4], info_temp[5], info_temp[3])
            if len(str(s_target)) == 10:
                out_res = '%s的(%s)对%s造成了%s点伤害。' % (
                    out_name(info_temp[0], all_name_list), s_skill[0],
                    out_name(info_temp[1], all_name_list), jx3.getdamage(info_temp[-1])
                )
        elif s_event == '19':
            info_temp = luadata.unserialize(all_desc[-1])
            s_caster = info_temp[0]
            s_skill = jx3.get_info(info_temp[1], info_temp[2], 1)
            if len(str(s_caster)) == 10:
                out_res = '%s开始释放(%s)。' % (
                    out_name(info_temp[0], all_name_list), s_skill[0]
                )
        elif s_event == '28':
            info_temp = luadata.unserialize(all_desc[-1])
            s_target = info_temp[0]
            if len(str(s_target)) == 10:
                out_res = '%s被重伤了。' % (
                    out_name(info_temp[0], all_name_list)
                )
        if t_desc in out_res and s_skill[0] != '':
            print('[%.2f] %s' % ((int(s_time) - int(start_time)) / 1000, out_res))


t_desc = '灵虫#107115'  # 查询的关键字
path = r"N:\jx3zhengshifupakV4\JX3\Game\JX3\bin\zhcn_hd\interface\MY#DATA\234187180624701126@zhcn_hd\userdata\combat_logs\2022-03-21-14-31-30-25人英雄雷域大泽-悉达罗摩.jcl"
t_event = '19'  # 21直接技能 14喊话 13buff 28被重伤  19技能开始释放   6进入场景  15系统黄字   10交互物件进入场景  9战斗状态变化
t_id = '28049.1'
test_main(path, t_event, t_id)
