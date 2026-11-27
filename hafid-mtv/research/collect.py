import urllib.request, urllib.parse, re, json, concurrent.futures
from pathlib import Path
OUTPUT=Path(__file__).resolve().parent/'results'
OUTPUT.mkdir(parents=True,exist_ok=True)
queries=['Sálin hans Jóns míns tónlistarmyndband','Nýdönsk official music video','SSSól tónlistarmyndband','Bubbi Morthens official video','Stuðmenn tónlistarmyndband','Todmobile tónlistarmyndband','Sykurmolarnir official video','Björk official music video','Sigur Rós official music video','Of Monsters and Men official music video','Ásgeir official music video','Daði Freyr official music video','Bríet tónlistarmyndband','GDRN official music video','Friðrik Dór official video','Jón Jónsson official music video','Hjálmar official music video','Mugison official music video','Prins Póló official music video','Moses Hightower official music video','Emmsjé Gauti official video','Úlfur Úlfur official video','Aron Can official video','Quarashi official music video','Botnleðja tónlistarmyndband','200000 Naglbítar tónlistarmyndband','Jet Black Joe official video','Ensími tónlistarmyndband','GusGus official music video','Unun tónlistarmyndband','Páll Óskar official video','Dikta official music video','Kaleo official music video','Emilíana Torrini official music video','Júníus Meyvant official music video','Vök official music video','Valdimar official video','Laufey official music video','Una Torfa tónlistarmyndband','Hatari official music video','HAM tónlistarmyndband','Baggalútur tónlistarmyndband']
def runs(o):return o.get('simpleText','') or ''.join(x.get('text','') for x in o.get('runs',[]))
def fetch(q):
 target=OUTPUT/(urllib.parse.quote(q,safe='')+'.json')
 if target.exists():return json.loads(target.read_text())
 try:
  u='https://www.youtube.com/results?search_query='+urllib.parse.quote(q)
  s=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read().decode()
  m=re.search(r'var ytInitialData = (.*?);</script>',s);data=json.loads(m[1]);out=[]
  def walk(o):
   if isinstance(o,dict):
    if 'videoRenderer' in o:
     v=o['videoRenderer'];out.append({'id':v['videoId'],'title':runs(v.get('title',{})),'uploader':runs(v.get('ownerText',{})),'duration':runs(v.get('lengthText',{})),'published':runs(v.get('publishedTimeText',{})),'query':q,'source':'https://www.youtube.com/watch?v='+v['videoId']})
    for v in o.values():walk(v)
   elif isinstance(o,list):
    for v in o:walk(v)
  walk(data);target.write_text(json.dumps(out,ensure_ascii=False,indent=2));return out
 except Exception as e:print('ERROR',q,str(e),flush=True);return []
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
 data=list(ex.map(fetch,queries))
(OUTPUT/'candidates.json').write_text(json.dumps([v for a in data for v in a],ensure_ascii=False,indent=2))
for q,ls in zip(queries,data):
 print('\n'+q)
 for v in ls[:8]:print(v['id'],v['duration'],v['title'],'|',v['uploader'])
