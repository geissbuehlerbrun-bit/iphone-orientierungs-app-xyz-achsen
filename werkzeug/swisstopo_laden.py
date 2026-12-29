import json,urllib.request as u,os,re,time
from concurrent.futures import ThreadPoolExecutor
def get(x,n=4):
    for i in range(n):
        try:return u.urlopen(x,timeout=60).read()
        except Exception as e:
            if i==n-1:raise
            time.sleep(2**i)
for c,pat in(('swissimage-dop10','_2_2056.tif'),('swissalti3d','_2_2056_5728.tif')):
    url=f'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.{c}/items?bbox=7.8215,46.4975,8.1305,46.7105&limit=100';best={}
    while url:
        d=json.loads(get(url))
        for f in d['features']:
            m=re.search(r'_(\d{4})_(\d+-\d+)$',f['id'])
            for k,a in f['assets'].items():
                if k.endswith(pat) and m and (m[2] not in best or best[m[2]][0]<m[1]):best[m[2]]=(m[1],a['href'])
        url=next((l['href'] for l in d['links'] if l['rel']=='next'),None)
    os.makedirs(c,exist_ok=True);json.dump(best,open(c+'.json','w'));print(c,len(best),{y:sum(v[0]==y for v in best.values()) for y in {v[0] for v in best.values()}},flush=True)
    def dl(kv):
        p=f'{c}/{kv[0]}.tif'
        if not os.path.exists(p):
            b=get(kv[1][1]);open(p+'.t','wb').write(b);os.rename(p+'.t',p)
    list(ThreadPoolExecutor(10).map(dl,best.items()));print(c,'fertig',flush=True)
