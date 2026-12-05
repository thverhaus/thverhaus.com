# Byggir public/taskmaster/index.html úr taskmaster-src/index.html svo hún virki í eldri iPad/Safari.
import re,subprocess,sys
src=open('taskmaster-src/index.html').read()
# 1) CSS-litir: venjuleg gildi fyrst, light-dark() bara þar sem það er stutt
m=re.search(r':root\{color-scheme:light dark;([^}]*)\}',src)
orig=m.group(0)
light=re.sub(r'light-dark\(([^,]+),[^)]+\)',r'\1',orig)
src=src.replace(orig,light+'\n@supports (color:light-dark(red,red)){'+orig+'}',1)
# 2) http -> https
src=src.replace('<meta charset="utf-8">','<meta charset="utf-8">\n<script>if(location.protocol==="http:"&&!/^(localhost|127\.)/.test(location.hostname))location.replace("https://"+location.host+location.pathname+location.search+location.hash)</script>',1)
# 3) JS fyrir eldri Safari, og CSS
def js(code):
    r=subprocess.run([sys.argv[1],'--loader=js','--target=safari11'],input=code,capture_output=True,text=True)
    if r.returncode: raise SystemExit(r.stderr)
    return r.stdout
def css(code):
    r=subprocess.run([sys.argv[1],'--loader=css','--target=safari11'],input=code,capture_output=True,text=True)
    if r.returncode: raise SystemExit(r.stderr)
    return r.stdout
src=re.sub(r'<script>(.*?)</script>',lambda m:'<script>'+(js(m.group(1)) if len(m.group(1))>500 else m.group(1))+'</script>',src,flags=re.S)
src=re.sub(r'<style>(.*?)</style>',lambda m:'<style>'+css(m.group(1))+'</style>',src,flags=re.S)
open('public/taskmaster/index.html','w').write(src)
print('built')
