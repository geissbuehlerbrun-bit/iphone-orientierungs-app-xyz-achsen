import json,io,subprocess,sys,numpy as np
from PIL import Image
O=sys.argv[1]
A=Image.new('RGBA',(1536,1536));N=Image.new('RGB',(1536,1536))
for k in range(4):
    A.paste(Image.open(f'tb/0{k}.png').convert('RGBA'),(0,k*384));N.paste(Image.open(f'tb/1{k}.png').convert('RGB'),(0,k*384))
# Farbe unter durchsichtige Stellen ziehen, damit keine Saeume entstehen
a=np.asarray(A).copy();m=a[...,3]>0
for k in range(4):
    s=slice(k*384,k*384+384);b=a[s];b[~m[s],:3]=(b[m[s]][:,:3].mean(0)*.8).astype('uint8')
Image.fromarray(a).save(O+'/baum.webp',quality=88,exact=True);N.save(O+'/baumn.jpg',quality=88,subsampling=0)
L=Image.new('RGBA',(1024,1024))
for i,n in enumerate(['a/leaves/pine_color.png','a/leaves/oak_color.png','a/leaves/ash_color.png','a/bark/oak_color_1k.jpg']):
    t=np.asarray(Image.open(n).convert('RGBA').resize((512,512),Image.LANCZOS)).copy();q=t[...,3]>90
    t[~q,:3]=(t[q][:,:3].mean(0)*.85).astype('uint8');L.paste(Image.fromarray(t),(i%2*512,i//2*512))
L.save(O+'/blatt.webp',quality=86,exact=True)
Q=[(0,0),(.5,0),(0,.5),(.5,.5)];lf=[0,0,1,2];out=[]
for k,(w,l) in enumerate(json.load(open('tb/near.json'))):
    d=dict(p=[],n=[],u=[],a=[],i=[])
    for g,q in((w,3),(l,lf[k])):
        b=len(d['p'])//3;d['p']+=[round(v*1000) for v in g['p']];d['n']+=[round(v*100) for v in g['n']];d['a']+=[round(v*100) for v in g['a']];d['i']+=[v+b for v in g['i']]
        u=np.array(g['u']).reshape(-1,2);u[:,1]=u[:,1]/4 if q==3 else 1-u[:,1];u=np.clip(u,.012,.988)*.5+np.array(Q[q]);d['u']+=[int(v) for v in np.round(u.ravel()*2000)]
    out.append(d)
json.dump(out,open(O+'/baum.json','w'),separators=(',',':'))
P={l.split()[1].split('/')[0]:l.split() for l in open('tex.txt')}
D=Image.new('RGB',(512,2560));M=Image.new('RGB',(512,2560))
git=lambda r,p:subprocess.run(['git','-C',r,'show','HEAD:'+p],capture_output=True).stdout
for i,n in enumerate(['rocky_terrain_02','rock_face_03','cliff_side','aerial_rocks_01','forest_leaves_03']):
    r,p=P[n]
    for im,s in((D,'diff'),(M,'nor_gl')):im.paste(Image.open(io.BytesIO(git(r,p.replace('diff',s)))).convert('RGB').resize((512,512),Image.LANCZOS),(0,i*512))
D.save(O+'/boden.jpg',quality=84);M.save(O+'/bodenn.jpg',quality=86,subsampling=0)
