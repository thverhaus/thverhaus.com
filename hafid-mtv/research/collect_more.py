from pathlib import Path
exec(Path(__file__).with_name('collect.py').read_text().split('with concurrent.futures.ThreadPoolExecutor')[0])
queries=['Todmobile Ég heyri raddir myndband','Todmobile Stúlkan myndband','Prins Póló Hamstra sjarma','Bríet Rólegur kúreki myndband','Bríet Esjan myndband','Ásgeir Leyndarmál myndband','Sálin hans Jóns míns Sódóma myndband','Unun Ég elska þig myndband','Írafár tónlistarmyndband','Greifarnir tónlistarmyndband','Botnleðja Ég vil allt myndband','Bubbi Egó Stórir strákar myndband','Dúkkulísurnar tónlistarmyndband','Mannakorn tónlistarmyndband','Svala Björgvins official music video','Sigríður Thorlacius Hjaltalín official video']
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:data=list(ex.map(fetch,queries))
for q,ls in zip(queries,data):
 print('\n'+q)
 for v in ls[:6]:print(v['id'],v['duration'],v['title'],'|',v['uploader'])
