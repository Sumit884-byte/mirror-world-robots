# Builds raw/obj/index.json: every openly licensed building or heritage model in Objaverse. Nothing is picked by hand.
import gzip, json, sys, io, urllib.request, concurrent.futures as cf, time
KEEP={'architecture','cultural-heritage-history','places-travel'}; OK={'by','by-sa','cc0'}
paths=json.load(gzip.open('paths.gz')); tree=[x['path'] for x in json.load(open('tree.json'))]
def one(p):
    for k in range(4):
        try:
            d=urllib.request.urlopen('https://huggingface.co/datasets/allenai/objaverse/resolve/main/'+p,timeout=60).read(); break
        except Exception as e:
            if k==3: return p,None
            time.sleep(2+k*3)
    o=[]
    for u,v in json.load(gzip.open(io.BytesIO(d))).items():
        if v['license'] not in OK or not KEEP&{c['name'] for c in v['categories']} or u not in paths or v.get('isAgeRestricted'): continue
        t=sorted(v['thumbnails']['images'],key=lambda i:abs(i['width']-300)); g=(v.get('archives') or {}).get('glb') or {}
        o.append([u,paths[u][5:12],v['name'],v['faceCount'],v['license'],v['user']['displayName'],v['likeCount'],t[0]['url'] if t else '',[x['slug'] for x in v['tags']][:14],g.get('size') or 0,(v.get('description') or '')[:160]])
    return p,o
out=[];bad=[]
with cf.ThreadPoolExecutor(6) as ex:
    for i,(p,o) in enumerate(ex.map(one,tree)):
        if o is None: bad.append(p)
        else: out+=o
        if i%20==0: print(i,len(out),flush=True)
json.dump(out,open('index.json','w'),ensure_ascii=False); print('done',len(out),'failed',bad)
