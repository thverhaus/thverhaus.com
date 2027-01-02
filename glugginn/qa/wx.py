import json,urllib.request,time,re,concurrent.futures as cf,os
O=os.environ['O']
def get(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Glugginn/0.3 (thverhaus.com)'}),timeout=30).read().decode('utf8')
        except Exception as e: err=e; time.sleep(1)
    return 'ERR %s'%err
X='https://xmlweather.vedur.is/?op_w=xml&type=forec&lang=is&view=xml&ids='
for s in ['5544;1;3471','5544%3B1%3B3471','5544,1,3471','5544;5982;6015']:
    r=get(X+s); print(s,re.findall(r'<station id="(\d+)" valid="(\d)"',r),len(r),r[:160].replace('\n',' '))
st=[s for s in json.loads(get('https://api.vedur.is/weather/stations')) if not s['ending']]
print('active',len(st),st[0])
reg={}
for r in ['bf','vf','na','sv','sa','su','fa','nv','ag','af','mi','hb','ah','sl']:
    pass
def one(s):
    r=get(X+str(s['station'])); n=len(re.findall('<forecast>',r)); m=re.search(r'<name>([^<]*)',r); return s['station'],n,m and m.group(1)
with cf.ThreadPoolExecutor(4) as ex: res={a:(n,m) for a,n,m in ex.map(one,st)}
out=[dict(id=s['station'],name=s['name'],lat=round(s['lat'],3),lon=round(s['lon'],3),ele=s.get('ele'),n=res[s['station']][0],owner=(s.get('owner') or '')[:30],type=s['type']) for s in st if res[s['station']][0]>50]
json.dump(out,open(O+'/stations.json','w'),ensure_ascii=False)
print('with forecast',len(out))
print(get('https://api.vedur.is/cap/v1/capcreator/forecast_regions')[:1500])
