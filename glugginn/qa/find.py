import re, sys
for n in re.findall(r'<node[^>]*>', sys.stdin.read()):
    t = re.search(r' text="([^"]*)"', n).group(1)
    if re.fullmatch(sys.argv[1], t, re.I):
        a = list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', n).group(1))))
        print((a[0] + a[2]) // 2, (a[1] + a[3]) // 2); break
