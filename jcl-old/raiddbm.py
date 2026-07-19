# -*- coding: utf-8 -*-
import os.path
import time
import csv
from collections import OrderedDict


def adddict(_Ordereddict, _key, _value):
    if _key not in _Ordereddict.keys():
        _Ordereddict[_key] = _value
        rmdict(_Ordereddict)
    else:
        _Ordereddict[_key] += ' & ' + _value


def adddict2(_dict, _key, _value):
    if _key not in _dict.keys():
        _dict[_key] = _value
    else:
        _dict[_key] += _value


def rmdict(_Ordereddict, time_range=6):
    if len(_Ordereddict.keys()) > time_range:
        _Ordereddict.popitem(last=False)


def getplayerdict(_dict):
    player_dict = {}
    for k in _dict.keys():
        if len(k) < 10:
            player_dict[k] = ''
    return player_dict


def isplayer(longlist, _dict):
    tarid = longlist[18]
    casid = longlist[17]
    out_cast = ''
    out_target = ''
    if len(casid) < 10 and casid != '0':  # 释放者为玩家
        out_cast = casid
    elif len(_dict.get(casid, '999999999999')) < 10:  # 释放者归属于玩家
        out_cast = _dict.get(casid, '')
    if len(tarid) < 10 and tarid != '0':  # 目标为玩家
        out_target = tarid
    return out_cast, out_target


def datatostr(_dict):
    longstr = ''
    for k, v in _dict.items():
        longstr += '\t - %s , %s' % (k, v)
    return longstr


def datatostr_death(_dict):
    longstr = ''
    tmp = []
    for k, v in _dict.items():
        tmp.append('\n\t  - %s , %s' % (k, v))
    tmp.reverse()
    for i in tmp:
        longstr += i
    return longstr


class pdata:
    def __init__(self):
        self.bedamage = 0
        self.bedamage_in_target = {}
        self.damage = 0
        self.damage_in_target = {}
        self.beheal = 0
        self.beheal_in_target = {}
        self.heal = 0
        self.heal_in_target = {}
        self.beheal_lastR = OrderedDict()
        self.bedamage_lastR = OrderedDict()
        self.bebuff_lastR = OrderedDict()
        self.cast_lastR = OrderedDict()
        self.death_R = {}

    def record_dict(self, mark, time_m, content):
        if mark == 'beheal_lastR':
            adddict(self.beheal_lastR, time_m, content)
        elif mark == 'bedamage_lastR':
            adddict(self.bedamage_lastR, time_m, content)
        elif mark == 'bebuff_lastR':
            adddict(self.bebuff_lastR, time_m, content)
        elif mark == 'cast_lastR':
            adddict(self.cast_lastR, time_m, content)
        elif mark == 'death_R':
            adddict2(self.death_R, time_m, content)

    def record_num(self, mark, target, content):
        # 受到伤害统计
        if mark == 'bedamage':
            self.bedamage += int(content)
            adddict2(self.bedamage_in_target, target, int(content))
        # 造成伤害统计
        elif mark == 'damage':
            self.damage += int(content)
            adddict2(self.damage_in_target, target, int(content))
        # 受到治疗统计
        elif mark == 'beheal':
            self.beheal += int(content)
            adddict2(self.beheal_in_target, target, int(content))
        # 造成治疗统计
        elif mark == 'heal':
            self.heal += int(content)
            adddict2(self.heal_in_target, target, int(content))

    def print_list(self):
        res = [
            '造成的有效伤害：%s' % self.damage,
            datatostr(self.damage_in_target),
            '造成的有效治疗：%s' % self.heal,
            datatostr(self.heal_in_target),
            '受到的有效伤害：%s' % self.bedamage,
            datatostr(self.bedamage_in_target),
            '受到的有效治疗：%s' % self.beheal,
            datatostr(self.beheal_in_target),
            # '受到治疗记录：%s' % datatostr(self.beheal_lastR),
            # '受到伤害记录：%s' % datatostr(self.bedamage_lastR),
            # 'buff获取记录：%s' % datatostr(self.bebuff_lastR),
            # '技能释放记录：%s' % datatostr(self.cast_lastR),
            '重伤记录：%s' % datatostr(self.death_R)
        ]
        return res


def printtimeformat(timefloat):
    float_str = str(timefloat).split('.')[-1]
    minute_str = str(int(timefloat / 60))
    sec_str = str(int(timefloat) % 60)
    return minute_str + ' : ' + sec_str + ' .' + float_str[0]


class raidevent:
    def __init__(self):
        self.death = {}
        self.alldamage = 0
        self.alldamage_in_target = {}
        self.allheal = 0
        self.bossskill = OrderedDict()
        self.bossskill2 = OrderedDict()

    def append_death(self, time_m, player, content):
        tmp = '%s,%s' % (time_m, player)
        self.death[tmp] = content

    def append_damage(self, target, content):
        self.alldamage += int(content)
        adddict2(self.alldamage_in_target, target, int(content))

    def print_list(self):
        res = ['技能轴：']
        if self.bossskill:
            for k, v in self.bossskill2.items():
                res.append('%s | %s - %s' % (printtimeformat(k), int(k), v))
        res.append('-' * 20)
        res.append('重伤记录：')
        for k, v in self.death.items():
            res.append('%s \n ---- %s' % (k, v))
        res.append('-' * 20)
        res.append('造成的总伤害：%s' % self.alldamage)
        res.append(datatostr(self.alldamage_in_target))
        res.append('-' * 20)
        return res

    def append_bossskill(self, time_m, time_m2, content, morestr=''):
        if time_m not in self.bossskill.keys():
            self.bossskill[time_m] = content + ' - ' +  morestr
        else:
            if content not in self.bossskill[time_m]:
                self.bossskill[time_m] += ',' + content + ' - ' + morestr
        time_m2 = float(int(time_m2) / 1000)
        if time_m2 not in self.bossskill2.keys():
            self.bossskill2[time_m2] = content + ' - ' +  morestr
        else:
            if content not in self.bossskill2[time_m2]:
                self.bossskill2[time_m2] += ',' + content + ' - ' + morestr


def getraidskill(encoding='utf-8'):
    global raidskill
    raidskill.clear()
    if not os.path.exists('bossskill.csv'):
        print('没有bossskill.csv 配置文件')
        return
    with open('bossskill.csv', 'r', encoding=encoding) as f:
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
            if tmp not in raidskill.keys():
                raidskill[tmp] = (row['描述'], int(row['lenth']) if row['lenth'] else 0)
        print('bossskill载入完成')
    # print(raidskill)


raidskill = {}

# if __name__ == '__main__':
# print(printtimeformat(-12))
