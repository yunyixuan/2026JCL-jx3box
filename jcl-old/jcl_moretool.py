# -*- coding；utf-8 -*-

import os
import time


# path = r'N:\jx3zhengshifupakV4\JX3\Game\JX3\bin\zhcn_hd\interface\MY#DATA'


def out_lastfile(path):
    my_data_list = os.listdir(path)
    new_mydata = ''
    last_t = 0
    for file in my_data_list:
        if file[-3:] != 'jcl': continue
        now_t = os.path.getmtime(path + '/' + file)
        if now_t > last_t:
            new_mydata = file
            last_t = now_t
    return new_mydata, last_t


def check_fileinrange(path, timerange=60 * 5):
    now_time = time.time()
    filename = allfile(path)
    target_folder = path + '/' + filename + '/userdata/combat_logs'
    target_filename, target_filetime = out_lastfile(target_folder)
    if filename == '':
        print('文件名为空，无法运行')
        return '', 'err'
    elif timerange > now_time - target_filetime > 0:
        return target_filename, path + '/' + filename + '/userdata/combat_logs' + '/' + target_filename
    else:
        return '', ''


def check_filenot0(path):
    res = os.path.getsize(path)
    if res == 0:
        return False
    else:
        return True


def check_nofile(name):
    # 用于将找到的文件比较前16个字符 也就是日期 年-月-日-时-分
    # 只要与任意一个文件的 以上时间相同，那么就False 避免重复分析
    f_list = os.listdir('output')
    for f in f_list:
        if len(f) < 16: continue # 排除可能存在的别的短名称日志
        if name[:16] == f[:16]:
            return False
    return True


def sort_filelist(pathlist):
    new_dict = {}
    new_list = []
    for c in pathlist:
        with open(c, 'r') as t:
            temp = t.readlines(1)
            ctime = temp[0].split('\t')[1]
            new_dict[ctime] = c
            new_list.append(ctime)
    new_list.sort(key=lambda a: int(a))
    return new_list, new_dict


def save_morefiletoone(pathlist):
    newpathlist, newpathdict = sort_filelist(pathlist)
    if '\\' in newpathdict[newpathlist[0]]:
        filename = newpathdict[newpathlist[0]].split('\\')[-1]
    else:
        filename = newpathdict[newpathlist[0]].split('/')[-1]
    with open('output/%s' % filename, 'w') as f:
        for c in newpathlist:
            if newpathdict[c][-3:] not in ['jcl', 'log']: continue
            with open(newpathdict[c], 'r') as t:
                f.write(t.read())
    return 'output/%s' % filename


def allfile(path):
    my_data_list = os.listdir(path)
    new_mydata = ''
    last_t = 0
    for folder in my_data_list:
        if os.path.exists(path + r'\%s\userdata\combat_logs' % folder):
            now_t = os.path.getmtime(path + r'\%s\userdata\combat_logs' % folder)
        else:
            continue
        if now_t > last_t:
            new_mydata = folder
            last_t = now_t
    return new_mydata
