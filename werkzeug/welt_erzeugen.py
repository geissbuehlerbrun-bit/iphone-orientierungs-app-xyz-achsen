"""Erzeugt die Weltdaten des Drohnenspiels aus freien Geodaten.
Aufruf: python bake.py <zielordner>   (braucht rasterio numpy scipy pillow)"""
import io,os,sys,urllib.request,numpy as np,rasterio
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from rasterio.transform import from_bounds
from rasterio.warp import reproject,Resampling
from scipy import ndimage as nd
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',AWS_NO_SIGN_REQUEST='YES')
OUT=sys.argv[1];R=20037508.342789244;S=2*R/8192
B=(4274*S-R,R-2898*S,4281*S-R,R-2891*S);N=1792;W=B[2]-B[0]
K=np.cos(np.radians(46.604));SIZE=W*K;CELL=SIZE/N
SUN_AZ,SUN_EL=238,25
def dem(z,b,n):
    s=2*R/2**z;x0,x1=int((b[0]+R)/s+1e-6),int(np.ceil((b[2]+R)/s-1e-6));y0,y1=int((R-b[3])/s+1e-6),int(np.ceil((R-b[1])/s-1e-6))
    def g(t):
        u=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{t[0]}/{t[1]}.png'
        a=np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(u).read())).convert('RGB')).astype(float);return t,a[...,0]*256+a[...,1]+a[...,2]/256-32768
    m=np.zeros(((y1-y0)*256,(x1-x0)*256),'float32')
    for (x,y),a in ThreadPoolExecutor(12).map(g,[(x,y) for x in range(x0,x1) for y in range(y0,y1)]):m[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
    o=np.zeros((n,n),'float32')
    reproject(m,o,src_transform=from_bounds(x0*s-R,R-y1*s,x1*s-R,R-y0*s,m.shape[1],m.shape[0]),src_crs='EPSG:3857',dst_transform=from_bounds(*b,n,n),dst_crs='EPSG:3857',resampling=Resampling.bilinear);return o
def warp(u,bands,b,n,rs):
    with rasterio.open('/vsicurl/'+u) as d:
        o=np.zeros((bands,n,n),'uint8')
        for i in range(bands):reproject(rasterio.band(d,i+1),o[i],dst_transform=from_bounds(*b,n,n),dst_crs='EPSG:3857',resampling=rs)
    return o
WC='https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N45E006_Map.tif'
TCI='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/32/T/MS/2022/7/S2B_32TMS_20220718_0_L2A/TCI.tif'
def save_h(h,p):  # 0.25 m Stufen, Differenz-kodiert, damit PNG klein bleibt
    q=np.round(h*4).astype('int64');d=q.copy();d[:,1:]-=q[:,:-1];d[1:,0]-=q[:-1,0]
    z=np.where(d>=0,2*d,-2*d-1);im=np.zeros((*h.shape,3),'uint8');im[...,0]=z>>8;im[...,1]=z&255;Image.fromarray(im).save(p,optimize=True)
OB=(B[0]-1.5*W,B[1]-1.5*W,B[2]+1.5*W,B[3]+1.5*W)
ex=ThreadPoolExecutor(5)
f=[ex.submit(dem,13,B,N),ex.submit(warp,WC,1,B,N,Resampling.nearest),ex.submit(warp,TCI,3,B,2048,Resampling.cubic),ex.submit(dem,10,OB,512),ex.submit(warp,WC,1,OB,512,Resampling.nearest)]
h,c,sat,oh,oc=[x.result() for x in f];c=c[0];oc=oc[0];h=nd.gaussian_filter(h,.7)
# Seen eben machen
lab,n=nd.label(nd.binary_opening(c==80,iterations=3));lake=np.zeros(h.shape,bool)
for i in range(1,n+1):
    m=lab==i
    if m.sum()>800:
        lv=np.median(h[m]);m=nd.binary_dilation(m,iterations=4)&(c==80);h[m]=lv;lake|=m;print('See',m.sum(),lv)
sm=lambda m,s=1:nd.gaussian_filter(m.astype('float32'),s)
forest,built,water=sm(c==10),sm(c==50,.7),sm(lake,.8)
Image.fromarray((np.stack([forest,built,water],-1)*255).astype('uint8')).save(OUT+'/mask.jpg',quality=88,subsampling=0)
save_h(h,OUT+'/height.png')
gy,gx=np.gradient(h,CELL);nl=np.sqrt(gx*gx+gy*gy+1)
def sun(az,el):a,e=np.radians(az),np.radians(el);return np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)
def lam(az,el):x,z,y=sun(az,el);return np.clip((-gx*x-gy*z+y)/nl,0,1)
# Sonnenlicht der Aufnahme teilweise herausrechnen
cor=np.clip(lam(150,62)/np.sin(np.radians(62)),.35,1.25)**-.6;cor=nd.zoom(cor,2048/N,order=1)
s=np.clip(sat.astype(float)*cor,0,255).transpose(1,2,0).astype('uint8');Image.fromarray(s).save(OUT+'/sat.jpg',quality=84)
x,z,y=sun(SUN_AZ,SUN_EL);ch=np.hypot(x,z);yy,xx=np.mgrid[0:N,0:N].astype('float32');sh=np.ones_like(h);d=1.5
while d*CELL*y/ch<4200-h.min():
    t=nd.map_coordinates(h,[yy+z/ch*d,xx+x/ch*d],order=1,mode='nearest');m=(h+d*CELL*y/ch-t)/(d*CELL*.03+2);sh=np.minimum(sh,np.clip(m*.5+.5,0,1));d*=1.045
    d+=.35
ao=np.ones_like(h)
for s_,k in((4,.012),(14,.005),(45,.0016)):ao*=np.clip(1-(nd.gaussian_filter(h,s_)-h)*k,.45,1.12)
Image.fromarray((np.clip(np.stack([sh,ao/1.2,ao*0],-1),0,1)*255).astype('uint8')).save(OUT+'/light.jpg',quality=88,subsampling=0)
save_h(oh,OUT+'/outer.png')
P={10:(34,52,26),20:(70,86,44),30:(88,104,52),40:(104,112,62),50:(120,116,108),60:(128,122,112),70:(240,243,248),80:(28,78,92),90:(80,96,60),100:(110,112,84)}
o=np.zeros((512,512,3),'float32')
for k_,v in P.items():o[oc==k_]=v
Image.fromarray(nd.gaussian_filter(o,(.6,.6,0)).astype('uint8')).save(OUT+'/outer.jpg',quality=85)
print('SIZE',SIZE,'CELL',CELL,'min/max',h.min(),h.max(),'sun',(x,y,z))
def pos(lat,lon,pk=0):
    X=(lon/180*R-B[0])/W;Y=(B[3]-np.log(np.tan(np.pi/4+np.radians(lat)/2))/np.pi*R)/W;i,j=int(Y*N),int(X*N)
    if pk:
        w=h[i-pk:i+pk+1,j-pk:j+pk+1];a=np.unravel_index(w.argmax(),w.shape);i,j=i-pk+a[0],j-pk+a[1]
    return round((j+.5-N/2)*CELL),round((i+.5-N/2)*CELL),round(float(h[i,j]))
for n_,la,lo,p in [('Eiger',46.5776,8.0053,10),('Mönch',46.5583,7.9972,10),('Jungfrau',46.5368,7.9626,10),('Schreckhorn',46.59,8.118,10),('Wetterhorn',46.6386,8.1153,10),('Schilthorn',46.5575,7.8353,10),('Männlichen',46.6130,7.9410,8),('Schynige Platte',46.6536,7.9106,3),('Harder Kulm',46.6974,7.8517,2),('Interlaken',46.6855,7.8632,0),('Lauterbrunnen',46.5935,7.9091,0),('Grindelwald',46.6242,8.0414,0),('Wengen',46.6083,7.9222,0),('Mürren',46.5594,7.8923,0),('Kleine Scheidegg',46.5853,7.9612,0),('Brienzersee',46.705,7.93,0)]:print(n_,pos(la,lo,p))
