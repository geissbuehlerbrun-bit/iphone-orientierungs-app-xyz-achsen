"""Zweite Ausbaustufe: Luftbild (SWISSIMAGE) und Hoehen (swissALTI3D) von swisstopo.
Aufruf: python bake2.py <kachelordner> <zielordner>"""
import sys,glob,os,numpy as np,rasterio
from PIL import Image
from rasterio.transform import from_bounds,from_origin
from rasterio.warp import reproject,Resampling
from scipy import ndimage as nd
ST,OUT=sys.argv[1:3];sys.argv=[sys.argv[0],OUT]
Image.MAX_IMAGE_PIXELS=None
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'welt_erzeugen.py')).read()
exec(src[:src.index('OB=(')])  # Raster, Sonne und Hilfsfunktionen der ersten Stufe
k=[tuple(map(int,os.path.basename(f)[:-4].split('-'))) for f in glob.glob(ST+'/swissalti3d/*.tif')]
x0,x1=min(a for a,_ in k),max(a for a,_ in k)+1;y0,y1=min(b for _,b in k),max(b for _,b in k)+1
print('km',x0,x1,y0,y1,len(k));P=500;TR=from_origin(x0*1000,y1*1000,2,2)
def mosaic(c,bands,dt,fill):
    m=np.full((bands,(y1-y0)*P,(x1-x0)*P),fill,dt)
    for f in glob.glob(f'{ST}/{c}/*.tif'):
        a,b=map(int,os.path.basename(f)[:-4].split('-'))
        if not(x0<=a<x1 and y0<=b<y1):continue
        with rasterio.open(f) as d:t=d.read(list(range(1,bands+1)),out_shape=(bands,P,P))
        m[:,(y1-1-b)*P:(y1-b)*P,(a-x0)*P:(a-x0+1)*P]=t
    return m
def to(m,n,rs,nod=None):
    o=np.zeros((m.shape[0],n,n),m.dtype)
    for i in range(m.shape[0]):reproject(m[i],o[i],src_transform=TR,src_crs='EPSG:2056',dst_transform=from_bounds(*B,n,n),dst_crs='EPSG:3857',resampling=rs,src_nodata=nod,dst_nodata=nod,num_threads=4)
    return o
dm=mosaic('swissalti3d',1,'float32',-9999);dm[dm<100]=-9999
h=to(dm,N,Resampling.average,-9999)[0];hn=to(dm,3072,Resampling.average,-9999)[0];del dm
old=dem(13,B,N);bad=h<100;print('Luecken Hoehe',bad.mean());h[bad]=old[bad]
b2=hn<100
if b2.any():hn[b2]=nd.zoom(old,3072/N,order=1)[b2]
c=warp(WC,1,B,N,Resampling.nearest)[0]
sm=lambda m,s=1:nd.gaussian_filter(m.astype('float32'),s)
im=mosaic('swissimage-dop10',3,'uint8',0);s=to(im,4096,Resampling.average).transpose(1,2,0);del im;print('Luecken Bild',(s.max(2)==0).mean())
lab,n=nd.label(nd.binary_opening(c==80,iterations=3));lake=np.zeros(h.shape,bool);L3=np.zeros(hn.shape,bool)
for i in range(1,n+1):
    m=lab==i
    if m.sum()>800:
        lv=float(np.median(h[m]));m=nd.binary_dilation(m,iterations=5)&(np.abs(h-lv)<1.2);h[m]=lv;lake|=m;print('See',m.sum(),lv)
forest,built,water=sm(c==10),sm(c==50,.7),sm(lake,.8)
Image.fromarray((np.stack([forest,built,water],-1)*255).astype('uint8')).save(OUT+'/mask.jpg',quality=88,subsampling=0)
save_h(h,OUT+'/height.png');Image.fromarray(s).save(OUT+'/sat.jpg',quality=80)
w3=nd.zoom(water,3072/N,order=1);cs=SIZE/3072;gy,gx=np.gradient(nd.gaussian_filter(hn,.5),cs);l=1/np.sqrt(gx*gx+gy*gy+1);k3=1-np.clip(w3*2,0,1)
nx,nz=-gx*l*k3,-gy*l*k3;Image.fromarray(np.clip(np.stack([nx*.5+.5,np.sqrt(np.clip(1-nx*nx-nz*nz,0,1)),nz*.5+.5],-1)*255+.5,0,255).astype('uint8')).save(OUT+'/normal.jpg',quality=86,subsampling=0)
def sun(az,el):a,e=np.radians(az),np.radians(el);return np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)
x,z,y=sun(SUN_AZ,SUN_EL);ch=np.hypot(x,z);yy,xx=np.mgrid[0:N,0:N].astype('float32');sh=np.ones_like(h);d=1.5
while d*CELL*y/ch<4200-h.min():
    t=nd.map_coordinates(h,[yy+z/ch*d,xx+x/ch*d],order=1,mode='nearest');sh=np.minimum(sh,np.clip((h+d*CELL*y/ch-t)/(d*CELL*.03+2)*.5+.5,0,1));d=d*1.045+.35
ao=np.ones_like(h)
for s_,q in((3,.013),(14,.005),(45,.0016)):ao*=np.clip(1-(nd.gaussian_filter(h,s_)-h)*q,.45,1.12)
Image.fromarray((np.clip(np.stack([sh,ao/1.2,ao*0],-1),0,1)*255).astype('uint8')).save(OUT+'/light.jpg',quality=88,subsampling=0)
print('min/max',h.min(),h.max())
