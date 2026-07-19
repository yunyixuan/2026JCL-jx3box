import struct, re, os

base = 'logsdat-test'
for i in range(4):
    fn = os.path.join(base, f'log_1_{i}_1000.jx3dat')
    with open(fn, 'rb') as f:
        data = f.read()
    size = struct.unpack('<I', data[8:12])[0]
    text = data[16:16+size].decode('gbk', errors='replace')
    keys = re.findall(r'\b(t\w+)=', text[:200])
    ncount = re.search(r'nCount=(\d+)', text)
    nc = ncount.group(1) if ncount else '?'
    print(f'log_1_{i}_1000: size={len(data)}, keys={keys}, nCount={nc}')
    print(f'  first: {text[:120]}')
    # Check for different summary and player sections
    if 'tDamage' in text[:50]:
        print('  -> DAMAGE file')
    elif 'tHeal' in text[:50]:
        print('  -> HEAL file')
    elif 'tBeDamage' in text[:50]:
        print('  -> DAMAGE TAKEN file')
    elif 'tBeHeal' in text[:50]:
        print('  -> HEAL TAKEN file')
    else:
        print(f'  -> UNKNOWN type')
    # Count players
    players = re.findall(r'\[(\d+)\]=\{tSkill=', text)
    print(f'  players: {len(players)}')
    print()
