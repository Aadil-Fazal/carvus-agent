with open('lib/core.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

balance = 0

for i, line in enumerate(lines[300:860], start=301):
    open_count = line.count('{')
    close_count = line.count('}')
    balance += open_count - close_count
    
    if '{' in line or '}' in line:
        print(f"Line {i:4d} [{balance:3d}]: {line.rstrip()[:80]}")

print(f"\nFinal balance: {balance}")
