# Builds the bundled worldwide base from raw/: elevation (terrarium z4), satellite colour, cities.
import numpy as np, json, math
from PIL import Image
m=np.zeros((4096,4096),np.float32)
for x in range(16):
  for y in range(16):
    a=np.asarray(Image.open(f'raw/z4/{x}-{y}.png').convert('RGB')).astype(np.float32); m[y*256:y*256+256,x*256:x*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
W,H=2160,1080; out=np.zeros((H,W),np.float32)
lon=(np.arange(W*2)+.5)/(W*2)*360-180
X=np.clip(((lon+180)/360*4096).astype(int),0,4095); acc=np.zeros((H*2,W*2),np.float32)
for j in range(H*2):
  lat=90-(j+.5)/(H*2)*180; la=max(-85,min(85,lat)); t=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*4096; y0=int(min(4095,t)); acc[j]=m[y0][X]
out=acc.reshape(H,2,W,2).mean((1,3)); v=np.clip(np.round(out)+12000,0,65535).astype(np.uint32)
Image.fromarray(np.dstack([v>>8,v&255,np.zeros_like(v)]).astype(np.uint8)).save('data/earth/elevation.png',optimize=True)
im=Image.open('raw/earth-blue-marble.jpg').convert('RGB'); im.save('data/earth/colour.jpg',quality=84)
P=json.load(open('raw/places.json'))['features']; o=[]
for f in P:
  p=f['properties']; o.append([p['name'],p['adm0name'],round(p['latitude'],3),round(p['longitude'],3),int(max(p['pop_max'],0))])
o.sort(key=lambda r:-r[4]); open('data/earth/cities.json','w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False) for r in o)+'\n]')
print(len(o),o[:3],out.min(),out.max()); 
for n,la,lo in [('Everest',27.99,86.92),('Tokyo',35.68,139.7),('Pacific',0,-150),('Denver',39.7,-104.9)]:
  print(n,out[int((90-la)/180*H),int((lo+180)/360*W)], im.getpixel((int((lo+180)/360*4096),int((90-la)/180*2048))))
