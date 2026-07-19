# parse_logsdat2.py
"""Parse new-style log .jx3dat files"""
import struct
import os

def parse_logsdat(filepath):
    with open(filepath, 'rb') as f:
        data = f.read()
    
    # 解析 binary header: CNDK (4) + flag(4) + size(4) + size2(4) = 16 bytes
    magic = data[:4]
    flag = struct.unpack('<I', data[4:8])[0]
    size = struct.unpack('<I', data[8:12])[0]
    size2 = struct.unpack('<I', data[12:16])[0]
    
    print(f"File: {os.path.basename(filepath)}")
    print(f"Magic: {magic}, Flag: {flag}, Size: {size}, Size2: {size2}")
    print(f"Data portion: {len(data) - 16} bytes (expected: {size})")
    
    # 解码 GBK Lua 文本
    lua_text = data[16:16+size].decode('gbk', errors='replace')
    print(f"Lua text length: {len(lua_text)}")
    print(f"First 300 chars: {lua_text[:300]}")
    print(f"Last 100 chars: {lua_text[-100:]}")
    
    # 手动解析 Lua table 结构
    # 格式: return {tDamage={...}}
    
    # 找出 tDamage 中的玩家条目
    idx = lua_text.find('tDamage=')
    if idx < 0:
        print("ERROR: tDamage not found!")
        return
    
    # 简单统计结构
    print("\n=== Structure Analysis ===")
    
    # 统计玩家数量
    import re
    # 匹配 [数字]={ 模式 (玩家条目)
    player_entries = re.findall(r'\[(\d+)\]=\{tSkill=', lua_text)
    print(f"Number of player entries (tSkill): {len(player_entries)}")
    print(f"Player DWIDs: {player_entries[:10]}...")
    
    # 提取第一个玩家数据，分析结构
    first_player = re.search(r'\[(\d+)\]=\{tSkill=\{(.+?)\}\},tInfo=', lua_text, re.DOTALL)
    if first_player:
        dwid = first_player.group(1)
        skills_text = first_player.group(2)
        print(f"\nFirst player DWID: {dwid}")
        print(f"Skills text length: {len(skills_text)}")
        print(f"First 200 chars of skills: {skills_text[:200]}")
    
    # 提取 tInfo
    tinfo_match = re.search(r'tInfo=\{([^}]+)\}', lua_text)
    if tinfo_match:
        print(f"\nFirst tInfo: {{{tinfo_match.group(1)}}}")
    
    # 提取 nTotalValue
    total_match = re.search(r'nTotalValue=(\d+)', lua_text)
    if total_match:
        print(f"\nFirst nTotalValue: {total_match.group(1)}")
    
    # 分析一个完整玩家条目
    player_block = re.search(r'\[(\d+)\]=\{tSkill=\{(.+?)\},tInfo=\{([^}]+)\},nTotalValue=(\d+)\}', lua_text, re.DOTALL)
    if player_block:
        print(f"\n=== First Player Full Structure ===")
        print(f"DWID: {player_block.group(1)}")
        print(f"nTotalValue: {player_block.group(4)}")
        print(f"tInfo: {player_block.group(3)}")
        
        # 解析技能条目
        skills_str = player_block.group(2)
        # 每个技能条目格式: {field=value,...}
        skill_entries = re.findall(r'\{([^}]+)\}', skills_str)
        print(f"Number of skill entries: {len(skill_entries)}")
        
        if skill_entries:
            print(f"\nFirst skill entry fields:")
            first_skill = skill_entries[0]
            for field in first_skill.split(','):
                field = field.strip()
                if '=' in field:
                    k, v = field.split('=', 1)
                    print(f"  {k.strip()} = {v.strip()}")
        
        print(f"\nLast skill entry fields:")
        last_skill = skill_entries[-1]
        for field in last_skill.split(','):
            field = field.strip()
            if '=' in field:
                k, v = field.split('=', 1)
                print(f"  {k.strip()} = {v.strip()}")
    
    # 全局结构
    print(f"\n=== Global Structure ===")
    # nCount, nRound
    ncount = re.search(r'nCount=(\d+)', lua_text)
    nround = re.search(r'nRound=(\d+)', lua_text)
    if ncount: print(f"nCount: {ncount.group(1)}")
    if nround: print(f"nRound: {nround.group(1)}")
    
    # 寻找顶层的 summary 条目
    # 格式: {dwID=...,nValuePer=...,nValue=...}
    summary_entries = re.findall(r'\{dwID=(\d+),nValuePer=(\d+),nValue=(\d+)\}', lua_text)
    print(f"\nSummary entries count: {len(summary_entries)}")
    
    # 检查是否有 tHeal 等额外的顶层key
    top_keys = re.findall(r'([a-zA-Z]\w+)=\{', lua_text[:500])
    print(f"Top-level keys: {top_keys}")

if __name__ == '__main__':
    import sys
    path = sys.argv[1] if len(sys.argv) > 1 else 'logsdat-test/log_1_0_1000.jx3dat'
    parse_logsdat(path)
