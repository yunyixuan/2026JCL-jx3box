#!/usr/bin/env python3
"""快速调试：打印 jx3dat 文件原始数据结构"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from test_jx3dat import LuaTableParser

test_dir = os.path.join(os.path.dirname(__file__), 'jx3dat-test')
files = [f for f in os.listdir(test_dir) if f.endswith('.jx3dat')]
filepath = os.path.join(test_dir, files[0])

with open(filepath, 'rb') as f:
    text = f.read().decode('gbk', errors='replace')

idx = text.find('return {')
p = LuaTableParser(text)
p.pos = idx + 7
data = p.parse()

print('Raw keys:', sorted(data.keys(), key=lambda k: int(k) if k.isdigit() else 9999))
print()

# 查看 data[8], data[9], data[10] 的值
for i in ['8', '9', '10']:
    val = data.get(i)
    if isinstance(val, dict):
        items = list(val.items())[:3]
        print(f'data["{i}"]: dict len={len(val)}, sample={items}')
        for k, v in items:
            print(f'  key={k!r} val={v!r} type(v)={type(v).__name__}')
    else:
        print(f'data["{i}"]: {val!r} ({type(val).__name__})')
print()

# 查看 data[11] 子内容
val = data.get('11')
if isinstance(val, dict):
    for k in list(val.keys())[:5]:
        v = val[k]
        print(f'data["11"]["{k}"]: type={type(v).__name__}')
        if isinstance(v, dict):
            items = list(v.items())[:5]
            print(f'  sub items: {items}')

# 查看 data[16] (damage) 子内容 
val = data.get('16')
if isinstance(val, dict):
    print(f'\ndata["16"] (damage?): keys={list(val.keys())}')
    p4 = val.get('4')
    if isinstance(p4, dict):
        items = list(p4.items())[:3]
        print(f'  players section keys: {list(p4.keys())[:5]}')
        for k, v in items:
            print(f'  player[{k}]: type={type(v).__name__}')
            if isinstance(v, dict):
                print(f'    player obj keys: {list(v.keys())[:6]}')
                print(f'    player[2] (total): {v.get("2")}')

# 查看 data[8] 的所有值
val = data.get('8')
if isinstance(val, dict):
    print(f'\ndata["8"] all entries:')
    for k, v in val.items():
        print(f'  {k}: {v!r}')
