import * as T from './three.module.min.js';
const $=i=>document.getElementById(i),V3=T.Vector3,PI=Math.PI;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const N=1792,SIZE=23526.742,CELL=SIZE/N,HALF=SIZE/2,ON=512,OSIZE=SIZE*4;
const SUN=new V3(-.76859,.42262,.48027).normalize();

// ---------- Laden ----------
const FILES={height:'welt/height.png',light:'welt/light.jpg',mask:'welt/mask.jpg',sat:'welt/sat.jpg',normal:'welt/normal.jpg',outer:'welt/outer.png',outerc:'welt/outer.jpg',baum:'natur/baum.webp',baumn:'natur/baumn.jpg',blatt:'natur/blatt.webp',boden:'natur/boden.jpg',bodenn:'natur/bodenn.jpg',near:'natur/baum.json'},TOTAL=16251679;
let got=0;
const load=async p=>{
  const r=await fetch(p);if(!r.ok)throw Error(p+' '+r.status);
  const rd=r.body.getReader(),parts=[];
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;$('bar').firstChild.style.width=Math.min(100,got/TOTAL*100)+'%'}
  if(p.endsWith('json'))return JSON.parse(await new Blob(parts).text());
  return createImageBitmap(new Blob(parts,{type:p.endsWith('png')?'image/png':p.endsWith('webp')?'image/webp':'image/jpeg'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})};
const pixels=(b,w=b.width,h=b.height)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,w,h);const d=x.getImageData(0,0,w,h).data;c.width=c.height=0;return d};
// Höhen: Differenzen in 0,25-m-Stufen
const heights=(b,n)=>{const d=pixels(b),h=new Float32Array(n*n);let first=0;
  for(let y=0;y<n;y++){let q=0;for(let x=0;x<n;x++){const i=y*n+x,z=d[i*4]*256+d[i*4+1],v=z&1?-(z+1)/2:z/2;if(x)q+=v;else q=first+=v;h[i]=q/4}}return h};
const normals=(h,n,cell)=>{const o=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,gx=(h[y*n+Math.min(x+1,n-1)]-h[y*n+Math.max(x-1,0)])/(2*cell),gz=(h[Math.min(y+1,n-1)*n+x]-h[Math.max(y-1,0)*n+x])/(2*cell),l=1/Math.hypot(gx,1,gz);
    o[i*4]=(-gx*l*.5+.5)*255;o[i*4+1]=l*255;o[i*4+2]=(-gz*l*.5+.5)*255;o[i*4+3]=255}return o};
let seed=7;const rnd=()=>((seed=Math.imul(seed^seed>>>15,1|seed)+0x6D2B79F5|0),((seed^seed>>>14)>>>0)/4294967296);
const hash=(a,b)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};

// Kachelbares Rauschen: RG Normale, B Wert, A Baumkronen
const noiseTex=()=>{const n=512,f=new Float32Array(n*n),o=new Uint8Array(n*n*4);
  for(let oct=0,p=6,a=1;oct<6;oct++,p*=2,a*=.56)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n*p,v=y/n*p,i=u|0,j=v|0,s=(u-i)*(u-i)*(3-2*(u-i)),t=(v-j)*(v-j)*(3-2*(v-j)),g=(a,b)=>hash(a%p+oct*97,b%p+oct*57);
    f[y*n+x]+=a*mix(mix(g(i,j),g(i+1,j),s),mix(g(i,j+1),g(i+1,j+1),s),t)}
  let lo=9,hi=0;for(const v of f){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  const P=26;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,gx=f[y*n+(x+1)%n]-f[y*n+(x+n-1)%n],gy=f[((y+1)%n)*n+x]-f[((y+n-1)%n)*n+x];
    const u=x/n*P,v=y/n*P;let m=9;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const ci=(Math.floor(u)+a+P)%P,cj=(Math.floor(v)+b+P)%P,dx=Math.floor(u)+a+hash(ci,cj+900)-u,dy=Math.floor(v)+b+hash(ci+500,cj)-v;m=Math.min(m,dx*dx+dy*dy)}
    o[i*4]=clamp(128-gx*900,0,255);o[i*4+1]=clamp(128-gy*900,0,255);o[i*4+2]=(f[i]-lo)/(hi-lo)*255;o[i*4+3]=clamp(1-Math.sqrt(m),0,1)*255}
  return dtex(o,n,T.RGBAFormat,T.UnsignedByteType,1)};
const dtex=(d,n,f,t,mip)=>{const x=new T.DataTexture(d,n,n,f,t);if(mip){x.wrapS=x.wrapT=T.RepeatWrapping;x.minFilter=T.LinearMipmapLinearFilter;x.magFilter=T.LinearFilter;x.generateMipmaps=true;x.anisotropy=4}else x.minFilter=x.magFilter=T.NearestFilter;x.needsUpdate=true;return x};
const itex=b=>{const x=new T.Texture(b);x.flipY=false;x.premultiplyAlpha=false;x.generateMipmaps=true;x.minFilter=T.LinearMipmapLinearFilter;x.anisotropy=8;x.needsUpdate=true;return x};

const layers=b=>{const n=512,c=b.height/n,x=new T.DataArrayTexture(new Uint8Array(pixels(b).buffer),n,n,c);x.format=T.RGBAFormat;x.type=T.UnsignedByteType;x.wrapS=x.wrapT=T.RepeatWrapping;x.minFilter=T.LinearMipmapLinearFilter;x.magFilter=T.LinearFilter;x.generateMipmaps=true;x.anisotropy=8;x.needsUpdate=true;x.mean=Array.from({length:c},(_,l)=>{const a=[0,0,0],d=x.image.data,o=l*n*n*4;for(let i=0;i<n*n;i+=7)for(let k=0;k<3;k++)a[k]+=d[o+i*4+k];const m=Math.ceil(n*n/7)*255;return new V3(a[0]/m+.02,a[1]/m+.02,a[2]/m+.02)});return x};

// ---------- Gemeinsames Licht ----------
const U={uSun:{value:SUN},uT:{value:0},uNoise:{value:null},uLight:{value:null},uH:{value:null},uCam:{value:new V3()}};
const COMMON=`
precision highp float;precision highp sampler2D;precision highp sampler2DArray;
uniform vec3 uSun,uCam;uniform float uT;uniform sampler2D uNoise,uLight,uH;
const float SIZE=${SIZE.toFixed(1)};
const vec3 SUNC=vec3(1.,.74,.47)*3.9;
vec3 sky(vec3 d){float h=max(d.y,0.),s=max(dot(d,uSun),0.);
  vec3 c=mix(vec3(.62,.66,.70),vec3(.10,.23,.47),1.-exp(-h*4.2));
  float side=pow(max(dot(normalize(d.xz+1e-4),normalize(uSun.xz)),0.),2.);
  c=mix(c,vec3(1.05,.70,.42),exp(-h*6.)*(.2+.62*side));
  return c+vec3(1.,.62,.3)*(pow(s,9.)*.35+pow(s,90.)*.6);}
vec3 haze(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);vec3 r=v/d;
  const float k=1./1250.;float a=exp(-(uCam.y-550.)*k),b=exp(-(p.y-550.)*k),dy=(p.y-uCam.y)*k;
  float m=abs(dy)<.001?a:(a-b)/dy;float f=1.-exp(-d*m*.000088-d*.000010);
  vec3 q=vec3(r.x,max(r.y,0.)*.35+.03,r.z);return mix(c,sky(normalize(q))*vec3(.80,.90,1.04),clamp(f,0.,1.));}
vec3 tone(vec3 c){c*=.92;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec2 lit(vec2 xz){vec2 u=xz/SIZE+.5;vec4 l=texture(uLight,u);float c=textureLod(uNoise,xz/11000.+uT*vec2(.0011,.0004),2.).b;return vec2((.06+.94*l.r)*mix(.42,1.,smoothstep(.36,.56,c)),l.g*1.2);}
vec3 ambient(vec3 n){return mix(vec3(.20,.17,.13),vec3(.36,.47,.66),n.y*.5+.5)*1.3;}
`;
const mat=(vs,fs,o={})=>new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:COMMON+vs,fragmentShader:COMMON+'out vec4 O;\n'+fs,uniforms:{...U,...(o.u||{})},...(o.p||{})});

// ---------- Start ----------
const cv=$('c');let R;
try{R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch{$('msg').textContent='Dein Browser kann kein WebGL. Öffne die Seite in Safari oder Chrome.';throw Error('WebGL')}
R.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(65,1,1.2,70000);
let H,OH,FOR,BUI,WAT,MN;
const hAt=(x,z)=>{const u=clamp((x+HALF)/CELL-.5,0,N-1.001),v=clamp((z+HALF)/CELL-.5,0,N-1.001),i=u|0,j=v|0,a=u-i,b=v-j,k=j*N+i;return mix(mix(H[k],H[k+1],a),mix(H[k+N],H[k+N+1],a),b)};
const mAt=(M,x,z)=>{const u=clamp((x+HALF)/CELL|0,0,N-1),v=clamp((z+HALF)/CELL|0,0,N-1);return M[v*N+u]/255};
const LAT0=Math.log(Math.tan(PI/4+46.70973594*PI/360)),LAT1=Math.log(Math.tan(PI/4+46.49839226*PI/360));
const ll=(la,lo)=>[((lo-7.822265625)/.3076171875-.5)*SIZE,((LAT0-Math.log(Math.tan(PI/4+la*PI/360)))/(LAT0-LAT1)-.5)*SIZE];

// ---------- Gelände ----------
const TFRAG=`
in vec3 vP;uniform sampler2D uN,uSat,uMask;uniform highp sampler2DArray uGC,uGN;uniform float uOuter;
uniform vec3 uGM[5];
vec3 gc(vec2 p,float l){vec3 q=texture(uGC,vec3(p,l)).rgb/uGM[int(l)];return q*sqrt(q);}
vec2 gn(vec2 p,float l){return texture(uGN,vec3(p,l)).xy*2.-1.;}
float nz(vec2 p){return texture(uNoise,p).b;}
void main(){
  vec2 uv=vP.xz/(uOuter>.5?SIZE*4.:SIZE)+.5;
  if(uOuter>.5&&max(abs(vP.x),abs(vP.z))<SIZE*.5-60.)discard;
  float d=distance(vP,uCam);
  vec3 n=normalize(texture(uN,uv).xyz*vec3(2.,1.,2.)-vec3(1.,0.,1.));
  vec3 s=texture(uSat,uv).rgb;vec3 m=uOuter>.5?vec3(0.):texture(uMask,uv).rgb;
  vec2 l=uOuter>.5?vec2(smoothstep(-.1,.25,dot(n,uSun)),1.):lit(vP.xz);
  float lum=dot(s,vec3(.3,.5,.2));
  float snow=smoothstep(.70,.90,lum)*smoothstep(1900.,2500.,vP.y);
  float slope=1.-n.y;
  float rock=smoothstep(.24,.42,slope)*(1.-snow)*(1.-m.r*.75);
  vec3 a=uOuter>.5?pow(s,vec3(1.75))*.62:pow(s,vec3(2.1))*.98;
  float g=dot(a,vec3(.33));a=mix(vec3(g),a,.92);
  float near=exp(-d/900.),mid=exp(-d/5000.);
  vec4 n1=texture(uNoise,vP.xz/310.),n2=texture(uNoise,vP.xz/47.),n3=texture(uNoise,vP.xz/7.3);
  // Wiesen
  float open=(1.-m.r)*(1.-rock)*(1.-snow);
  a*=mix(1.,.86+.18*n1.b+.12*n2.b,open*mid);
  float dn=exp(-d/420.),dm=exp(-d/2200.);
  if(open*dm>.02){float scree=smoothstep(.30,.10,g*2.2)*0.+smoothstep(1700.,2350.,vP.y);
    vec2 w=vP.xz;vec3 t1=mix(gc(w/11.,0.),gc(w/14.,3.),scree),t2=mix(gc(w.yx/83.,0.),gc(w.yx/95.,3.),scree);
    a*=mix(vec3(1.),t1,open*dn*.95)*mix(vec3(1.),t2,open*dm*.35);
    vec2 q=mix(gn(w/11.,0.),gn(w/14.,3.),scree)*dn+mix(gn(w.yx/83.,0.),gn(w.yx/95.,3.),scree).yx*.8*dm;n=normalize(n+vec3(q.x,0.,-q.y)*.75*open);}
  // Fels: fotografierte Wand, von zwei Seiten aufgelegt
  if(rock>.01){float tw=smoothstep(.35,.65,abs(n.x)/(abs(n.x)+abs(n.z)+1e-4));vec2 ta=vec2(vP.x+vP.z*.21,-vP.y+vP.x*.10),tb=vec2(vP.z-vP.x*.17,-vP.y-vP.z*.08);
    vec2 A=ta/vec2(210.,170.),BB=tb/vec2(210.,170.);vec3 k=vec3(1.);vec2 w=vec2(0.);
    #define WAND(S,L,C,Q) k*=mix(vec3(1.),mix(gc(A*S,L),gc(BB*S,L),tw),C);w+=mix(gn(A*S,L),gn(BB*S,L),tw)*Q;
    if(mid>.04){WAND(1.,1.,.40*mid,.5*mid)}
    if(dm>.03){WAND(6.3,2.,.75*dm,.7*dm)}
    if(dn>.03){WAND(29.,1.,.8*dn,.6*dn)}
    k=mix(vec3(dot(k,vec3(.333))),k,.35);
    vec3 rc=mix(vec3(.17,.16,.15),a*1.05,.85);a=mix(a,rc*k,rock*(uOuter>.5?.4:1.));
    vec3 tn=normalize(vec3(-n.z,0.,n.x)+1e-4);tn*=mix(sign(tn.x+1e-5),sign(tn.z+1e-5),step(.5,tw));n=normalize(n+(tn*w.x+vec3(0.,w.y,0.))*rock);}
  // Wald aus der Ferne: Kronendach
  if(m.r>.02){float c1=texture(uNoise,vP.xz/215.).a,c2=texture(uNoise,vP.zx/330.+.3).a;float c=mix(c1,c2,.45);
    vec3 f=mix(vec3(.010,.021,.012),vec3(.050,.082,.032),smoothstep(.25,.9,c));f*=.75+.7*n1.b;f=mix(f,f*vec3(1.2,1.12,.8),n2.b*.5);
    f=mix(f,a*.95,.55+.35*smoothstep(500.,2400.,d));f=mix(f,vec3(.030,.024,.014)*gc(vP.xz/6.,4.),exp(-d/520.)*smoothstep(.42,.26,slope));a=mix(a,f,m.r);
    n=normalize(n+vec3(n2.x-.5,0.,n2.y-.5)*.5*m.r*(1.-near)*mid);}
  if(snow>.01){a=mix(a,vec3(.80,.83,.88)*(.86+.2*n1.b),snow*.6);n=normalize(n+vec3(n1.x-.5,0.,n1.y-.5)*.15*snow+vec3(n2.x-.5,0.,n2.y-.5)*.18*snow*mid);}
  else n=normalize(n+vec3(n2.x-.5,0.,n2.y-.5)*.35*open*mid+vec3(n3.x-.5,0.,n3.y-.5)*.1*near);
  a=mix(a,vec3(.17,.165,.15)*(.6+.7*n2.b),m.g*.12*(1.-m.b));
  float df=max(dot(n,uSun),0.)*l.x;
  vec3 c=a*(SUNC*df+ambient(n)*l.y+vec3(.16,.10,.05)*(1.-n.y)*l.y);
  if(m.b>.35){ // See mit Spiegelung der Berge
    vec3 v=normalize(vP-uCam);vec2 w=vP.xz;
    vec2 q=(texture(uNoise,w/61.+uT*vec2(.012,.008)).xy+texture(uNoise,w/23.-uT*vec2(.02,.013)).xy-1.)*(.075*exp(-d/2500.)+.008);
    vec3 wn=normalize(vec3(q.x,1.,q.y));vec3 r=reflect(v,wn);r.y=abs(r.y)+.004;r=normalize(r);
    vec3 rc=sky(r);float t=60.;vec3 p=vP;
    for(int i=0;i<26;i++){p=vP+r*t;if(p.y>4300.||max(abs(p.x),abs(p.z))>SIZE*.5)break;
      ivec2 ip=ivec2((p.xz/SIZE+.5)*${N}.);float h=texelFetch(uH,ip,0).r;
      if(h>p.y){vec2 pu=p.xz/SIZE+.5;vec3 mc=pow(texture(uSat,pu).rgb,vec3(2.1))*.9;vec3 pn=normalize(texture(uN,pu).xyz*vec3(2.,1.,2.)-vec3(1.,0.,1.));vec2 pl=lit(p.xz);
        rc=haze(mc*(SUNC*max(dot(pn,uSun),0.)*pl.x+ambient(pn)*pl.y),p);break;}
      t*=1.19;}
    float fr=.03+.97*pow(1.-max(dot(-v,wn),0.),5.);
    vec3 deep=vec3(.012,.085,.095)*(ambient(vec3(0.,1.,0.))+SUNC*.35*l.x);
    vec3 wc=mix(deep,rc,fr)+vec3(1.,.7,.4)*pow(max(dot(r,uSun),0.),420.)*9.*l.x;
    c=mix(c,wc,smoothstep(.35,.6,m.b));}
  O=vec4(tone(haze(c,vP)),1.);
}`;
const chunks=[];
const buildTerrain=(B,on)=>{
  const Q=16,C=N/Q,geos=[1,2,4,8].map(st=>{const n=C/st,p=[],ix=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)p.push(i*st,0,j*st);
    const id=(i,j)=>j*(n+1)+i;for(let j=0;j<n;j++)for(let i=0;i<n;i++)ix.push(id(i,j),id(i,j+1),id(i+1,j),id(i+1,j),id(i,j+1),id(i+1,j+1));
    const edge=[];for(let i=0;i<n;i++)edge.push([id(i+1,0),id(i,0)],[id(i,n),id(i+1,n)],[id(0,i),id(0,i+1)],[id(n,i+1),id(n,i)]);
    for(const[a,b]of edge){const k=p.length/3;p.push(p[a*3],-1,p[a*3+2],p[b*3],-1,p[b*3+2]);ix.push(a,k,b,b,k,k+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);return g});
  const u={uN:{value:itex(B.normal)},uSat:{value:itex(B.sat)},uMask:{value:itex(B.mask)},uOuter:{value:0},uGC:{value:layers(B.boden)},uGM:{value:null},uGN:{value:layers(B.bodenn)}};
  u.uGM.value=u.uGC.value.mean;
  const vs=`uniform vec2 uOff;out vec3 vP;void main(){ivec2 i=min(ivec2(position.xz+uOff),ivec2(${N-1}));float h=texelFetch(uH,i,0).r+position.y*45.;
    vP=vec3((float(i.x)+.5)*${CELL.toFixed(6)}-SIZE*.5,h,(float(i.y)+.5)*${CELL.toFixed(6)}-SIZE*.5);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
  for(let j=0;j<Q;j++)for(let i=0;i<Q;i++){let lo=9e9,hi=0;for(let y=0;y<=C;y+=2)for(let x=0;x<=C;x+=2){const h=H[Math.min(j*C+y,N-1)*N+Math.min(i*C+x,N-1)];lo=Math.min(lo,h);hi=Math.max(hi,h)}
    const m=new T.Mesh(geos[3],mat(vs,TFRAG,{u:{...u,uOff:{value:new T.Vector2(i*C,j*C)}}}));m.frustumCulled=false;m.matrixAutoUpdate=false;scene.add(m);
    chunks.push({m,geos,b:new T.Box3(new V3(i*C*CELL-HALF,lo-46,j*C*CELL-HALF),new V3((i+1)*C*CELL-HALF+CELL,hi+5,(j+1)*C*CELL-HALF+CELL))})}
  // Umland
  const og=new T.BufferGeometry(),p=[],ix=[],st=2,n=ON/st;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const a=Math.min(i*st,ON-1),b=Math.min(j*st,ON-1),x=((a+.5)/ON-.5)*OSIZE,z=((b+.5)/ON-.5)*OSIZE,e=Math.max(Math.abs(x),Math.abs(z))-HALF;
    p.push(x,OH[b*ON+a]-(e<0?140:0),z)}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;ix.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
  og.setAttribute('position',new T.Float32BufferAttribute(p,3));og.setIndex(ix);
  const on2=dtex(on.o,ON,T.RGBAFormat,T.UnsignedByteType,1);on2.wrapS=on2.wrapT=T.ClampToEdgeWrapping;
  const om=new T.Mesh(og,mat('out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',TFRAG,{u:{uN:{value:on2},uSat:{value:itex(B.outerc)},uMask:u.uMask,uGC:u.uGC,uGM:u.uGM,uGN:u.uGN,uOuter:{value:1}}}));om.frustumCulled=false;om.renderOrder=2;scene.add(om)};

// ---------- Himmel und Wolken ----------
const buildSky=()=>{
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const m=new T.Mesh(g,mat('uniform mat4 uInv;out vec3 vD;void main(){vec4 p=uInv*vec4(position.xy,1.,1.);vD=p.xyz/p.w-uCam;gl_Position=vec4(position.xy,1.,1.);}',
  `in vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=sky(d);
    if(d.y>.015){vec2 p=d.xz/(d.y+.10);float a=texture(uNoise,p*.09+uT*.0006).b,b=texture(uNoise,p*vec2(.31,.17)+uT*.001).b;
      float k=smoothstep(.50,.86,a*.68+b*.38)*smoothstep(.015,.2,d.y);float s=max(dot(d,uSun),0.);
      c=mix(c,mix(vec3(.86,.72,.68),vec3(1.5,1.05,.68),pow(s,3.)),k*.62);}
    c+=vec3(1.,.8,.5)*smoothstep(.99965,.99985,dot(d,uSun))*14.;O=vec4(tone(c),1.);}`,{u:{uInv:{value:new T.Matrix4()}},p:{depthWrite:false,depthFunc:T.LessEqualDepth}}));
  m.frustumCulled=false;m.renderOrder=5;m.onBeforeRender=()=>m.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);scene.add(m);
  // Wolkenbänke an den Gipfeln
  const off=[],n=[];const spots=[[2900,1900,2650],[600,5600,2900],[-2600,6500,2700],[7600,1200,2700],[9200,-2600,2500],[-9200,4300,2350],[4600,6800,3500],[-3300,-3500,2300],[3300,-6800,2350],[-7600,8600,2700],[8200,-8200,2300],[8800,6900,3500]];
  for(const[x,z,y]of spots)for(let i=0;i<9;i++){const a=rnd()*6.28,r=rnd()*700;off.push(x+Math.cos(a)*r*1.5,y+(rnd()-.5)*170,z+Math.sin(a)*r,260+rnd()*330);n.push(rnd())}
  const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));q.setIndex([0,1,2,0,2,3]);
  q.setAttribute('o',new T.InstancedBufferAttribute(new Float32Array(off),4));q.setAttribute('s',new T.InstancedBufferAttribute(new Float32Array(n),1));q.instanceCount=n.length;
  const c=new T.Mesh(q,mat(`in vec4 o;in float s;out vec2 vU;out float vS,vF;out vec3 vP;void main(){vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    vec3 b=o.xyz+vec3(uT*2.,0.,0.);vP=b+r*position.x*o.w*1.5+u*position.y*o.w*.62;vU=position.xy;vS=s;vF=smoothstep(250.,1100.,distance(uCam,b));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  `in vec2 vU;in float vS,vF;in vec3 vP;void main(){float a=texture(uNoise,vU*.17+vS*7.).b,b=texture(uNoise,vU*.42+vS*3.+uT*.002).b;float r=length(vU);
    float k=smoothstep(.12,.75,(a*.75+b*.5)-r*.72+.12)*vF*.5;if(k<.004)discard;
    vec3 v=normalize(vP-uCam);float s=max(dot(v,uSun),0.);vec3 c=mix(vec3(.50,.54,.64),vec3(1.35,1.02,.76),clamp(vU.y*.45+.45+(b-.5)*.8,0.,1.));c+=vec3(1.,.6,.3)*pow(s,6.)*.7;
    O=vec4(tone(haze(c,vP)),k*smoothstep(1.,.7,r));}`,{p:{transparent:true,depthWrite:false,side:T.DoubleSide}}));c.frustumCulled=false;c.renderOrder=6;scene.add(c)};

// ---------- Bäume ----------
const pack=(p,s,ix)=>({p:new T.Float32BufferAttribute(p,3),s:new T.Float32BufferAttribute(s,4),ix:new T.Uint16BufferAttribute(ix,1)});
const TC=200,TR=2700,NEAR=95,cells=new Map();let HOUSE,CARD,SHAD,imat,smat,hmat,hsmat;const nearT=[];
const TREELIT=`
vec3 leafLight(vec3 a,vec3 n,vec3 p,float hy,float ao){vec2 l=lit(p.xz);vec3 v=normalize(p-uCam);float w=clamp((dot(n,uSun)+.45)/1.45,0.,1.);
  float back=pow(max(dot(v,uSun),0.),4.)*ao;return a*(SUNC*(w*w*1.05+back*.7)*l.x*(.35+.65*hy)+ambient(n)*l.y*(.30+.70*hy));}
vec3 tint(float h){float t=fract(h*7.31);return mix(vec3(.62,.62,.62),vec3(1.0,.88,.76),t);}`;
const buildTrees=B=>{
  const wrap=b=>{const x=itex(b);x.anisotropy=8;return x},at={value:wrap(B.baum)},an={value:wrap(B.baumn)},lf={value:wrap(B.blatt)};
  CARD=pack([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,1,2,0,2,3]);
  const p=[],q=[],ix=[];for(let i=0;i<=5;i++){p.push(-.5,i/5,0,.5,i/5,0);q.push(0,0,0,0,0,0,0,0);if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)}SHAD=pack(p,q,ix);
  // Ferne Bäume: gerenderte Ansichten aus vier Blickhöhen
  imat=mat(`in vec4 o;in vec2 q;uniform float uFar;out vec3 vP;out vec2 vU;out mat3 vM;out float vH,vS,vY;flat out float fS;void main(){
    vec3 b=o.xyz,t=uCam-(b+vec3(0.,o.w*.5,0.));float d=length(t);vec3 H=normalize(vec3(t.x,0.,t.z)+1e-5);float e=asin(clamp(t.y/d,-1.,1.))*57.3+(fract(q.x*31.)-.5)*14.;
    float k=e<14.?0.:e<41.?1.:e<67.?2.:3.;float el=k<.5?0.:k<1.5?.4887:k<2.5?.9599:1.3963;vec3 r=vec3(H.z,0.,-H.x),u=vec3(0.,cos(el),0.)-H*sin(el);
    float f=(d<${NEAR}.?0.:1.)*(1.-smoothstep(${TR-500}.,${TR-60}.,d+q.x*300.));float z=o.w*1.08*f*(d>1050.?1.28:1.);float m=fract(q.x*57.)<.5?-1.:1.;
    vP=b+vec3(0.,z*.4630,0.)+(r*position.x+u*(position.y-.5))*z;vU=vec2((k+.5+position.x*m*.985)/4.,(floor(q.y)+.5-(position.y-.5)*.985)/4.);
    vM=mat3(r*m,vec3(0.,1.,0.),H);vH=q.y;vY=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);if(f<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
  TREELIT+`in vec3 vP;in vec2 vU;in mat3 vM;in float vH,vY;uniform sampler2D uA,uB;void main(){vec4 c=texture(uA,vU);float d=distance(vP,uCam);
    float a=(c.a-.42)/max(fwidth(c.a),1e-3)+.5;a=mix(a,c.a*1.7,smoothstep(500.,1500.,d));if(a<.12)discard;
    vec3 n=normalize(vM*(texture(uB,vU).xyz*2.-1.));vec3 al=pow(c.rgb,vec3(2.2))*tint(vH);al=mix(vec3(dot(al,vec3(.3,.6,.1))),al,.74)*1.12;
    O=vec4(tone(haze(leafLight(al,n,vP,vY,c.g*2.),vP)),clamp(a,0.,1.));}`,{u:{uA:at,uB:an},p:{alphaToCoverage:true,side:T.DoubleSide}});
  // Schatten der Bäume auf dem Boden
  const sh=`uniform float uHouse;in vec4 o,q;out vec2 vU;out vec3 vP;out float vF;
    float hh(vec2 x){vec2 g=clamp((x/SIZE+.5)*${N}.-.5,vec2(0.),vec2(${N-2}.));ivec2 i=ivec2(g);vec2 f=fract(g);return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y);}
    void main(){vec2 L=-normalize(uSun.xz);float w=uHouse>.5?(q.y+o.w)*.62:o.w*1.08,h=uHouse>.5?q.z:o.w*1.08;vec2 s=vec2(-L.y,L.x);vec2 x=o.xz+s*position.x*w+L*(position.y*h*2.0-(uHouse>.5?0.:.03*h));vF=1.-smoothstep(420.,760.,distance(uCam,o.xyz));
    vP=vec3(x.x,hh(x)+.35+distance(uCam.xz,x)*.0035,x.y);vU=uHouse>.5?vec2(position.x,position.y):vec2((.5+position.x*.985)/4.,(floor(q.y)+.5-(position.y-.5)*.985)/4.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  sf=`in vec2 vU;in vec3 vP;in float vF;uniform sampler2D uA;uniform float uHouse;void main(){float a=uHouse>.5?smoothstep(.5,.42,abs(vU.x))*smoothstep(1.,.8,vU.y):smoothstep(.2,.6,textureLod(uA,vU,1.5).a);a*=vF*.62*smoothstep(.1,.7,lit(vP.xz).x);if(a<.01)discard;O=vec4(.012,.018,.032,a);}`;
  const sp={transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2};
  smat=mat(sh.replace('in vec4 o,q;','in vec4 o;in vec2 q;').replaceAll('q.z','0.').replace('(q.y+o.w)*.62','0.'),sf,{u:{uA:at,uHouse:{value:0}},p:sp});hsmat=mat(sh,sf,{u:{uA:at,uHouse:{value:1}},p:sp});
  // Nahe Bäume: echte Geometrie aus Zweigen
  const nm=mat(`in vec3 nn;in vec2 tu;in float ta;in vec4 o;in vec2 q;out vec3 vP,vN;out vec2 vU;out float vA,vY,vH;void main(){float a=q.x*6.283,c=cos(a),i=sin(a);mat2 r=mat2(c,i,-i,c);vec3 p=position/1000.*o.w;p.xz=r*p.xz;
    float w=position.y/1000.;p.xz+=vec2(sin(uT*1.3+o.x*.07),cos(uT*1.1+o.z*.06))*w*w*o.w*.010+sin(uT*4.+position.zx*.02)*ta*.0006;vP=o.xyz+p;vN=nn/100.;vN.xz=r*vN.xz;vU=tu/2000.;vA=ta/100.;vY=w;vH=q.y;
    float d=distance(uCam,o.xyz+vec3(0.,o.w*.5,0.));gl_Position=d<${NEAR}.?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(2.,2.,2.,1.);}`,
  TREELIT+`in vec3 vP,vN;in vec2 vU;in float vA,vY,vH;uniform sampler2D uA;void main(){vec4 c=texture(uA,vU);bool bark=vU.x>.5&&vU.y>.5;float a=bark?1.:(c.a-.4)/max(fwidth(c.a),1e-3)+.5;if(a<.12)discard;
    vec3 al=pow(c.rgb,vec3(2.2))*(bark?vec3(.8):tint(vH)*(vH<2.?vec3(.46,.52,.50):vec3(.62,.66,.52)))*pow(vA,1.6);O=vec4(tone(haze(leafLight(al,normalize(vN),vP,vY,vA),vP)),clamp(a,0.,1.));}`,{u:{uA:lf},p:{alphaToCoverage:true,side:T.DoubleSide}});
  B.near.forEach((g,k)=>{const b=new T.InstancedBufferGeometry(),M=260;b.setAttribute('position',new T.Int16BufferAttribute(g.p,3));b.setAttribute('nn',new T.Int8BufferAttribute(g.n,3));b.setAttribute('tu',new T.Int16BufferAttribute(g.u,2));b.setAttribute('ta',new T.Int16BufferAttribute(g.a,1));b.setIndex(g.i);
    const o=new T.InstancedBufferAttribute(new Float32Array(M*4),4),q=new T.InstancedBufferAttribute(new Float32Array(M*2),2);o.setUsage(T.DynamicDrawUsage);q.setUsage(T.DynamicDrawUsage);b.setAttribute('o',o);b.setAttribute('q',q);b.instanceCount=0;const m=new T.Mesh(b,nm);m.frustumCulled=false;scene.add(m);nearT.push({b,o,q,M})})};
const NP=new V3(1e9,0,0),ND=new V3();let nf=0;
const gatherNear=()=>{cam.getWorldDirection(ND);if(++nf%5&&NP.distanceToSquared(cam.position)<60)return;NP.copy(cam.position);const n=[0,0,0,0],R2=(NEAR+22)**2,cx=Math.floor(NP.x/TC),cz=Math.floor(NP.z/TC);
  for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const c=cells.get((cx+i)+','+(cz+j));if(!c||!c.o)continue;const A=c.o,Q=c.q;for(let k=0,m=A.length/4;k<m;k++){const x=A[k*4]-NP.x,y=A[k*4+1]+A[k*4+3]*.5-NP.y,z=A[k*4+2]-NP.z;if(x*x+y*y+z*z>R2||x*ND.x+y*ND.y+z*ND.z<-24)continue;const t=Q[k*2+1]|0,g=nearT[t];if(n[t]>=g.M)continue;g.o.array.set(A.subarray(k*4,k*4+4),n[t]*4);g.q.array.set(Q.subarray(k*2,k*2+2),n[t]*2);n[t]++}}
  nearT.forEach((g,t)=>{g.b.instanceCount=n[t];g.o.needsUpdate=g.q.needsUpdate=true})};
const inst=(g,o,q,m)=>{const b=new T.InstancedBufferGeometry();b.setAttribute('position',g.p);b.setAttribute('s',g.s);b.setIndex(g.ix);b.setAttribute('o',o);b.setAttribute('q',q);b.instanceCount=o.count;const x=new T.Mesh(b,m);x.frustumCulled=false;x.matrixAutoUpdate=false;return x};
const makeCell=(cx,cz)=>{const E=[],n=23,st=TC/n;let lo=9e9,hi=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=cx*n+i,b=cz*n+j,r1=hash(a,b),r2=hash(a+7919,b),r3=hash(a,b+6101),r4=hash(a+331,b+177),x=(a+.1+r1*.8)*st,z=(b+.1+r2*.8)*st;
    if(Math.abs(x)>HALF-30||Math.abs(z)>HALF-30)continue;
    const f=mAt(FOR,x,z);if(r3>(f>.5?.93:f>.25?.35:mAt(BUI,x,z)>.4?.09:.012))continue;if(mAt(WAT,x,z)>.1||(f<.5&&mAt(BUI,x,z)>.4&&r4<.5))continue;
    const h=hAt(x,z);if(h>2250)continue;const gx=hAt(x+9,z)-h,gz=hAt(x,z+9)-h;if(gx*gx+gz*gz>270)continue;
    const s=(17+15*r4)*(1-.60*smooth(1550,2200,h)),bl=hash(a>>2,b>>2)*.5+r2*.5<.5*(1-smooth(700,1350,h)),t=bl?(r3*91%1<.5?2:3):(r3*91%1<.6?0:1);
    E.push([hash(a+15,b+88),x,h-.5-Math.hypot(gx,gz)*.10,z,bl?s*.82:s,r1,t+Math.min(.98,r4*.6+r3*.4)]);lo=Math.min(lo,h);hi=Math.max(hi,h)}
  const c={m:[],tree:1,n:E.length,b:new T.Box3(new V3(cx*TC-20,lo-5,cz*TC-20),new V3((cx+1)*TC+20,hi+36,(cz+1)*TC+20)),x:(cx+.5)*TC,z:(cz+.5)*TC};
  if(E.length){E.sort((a,b)=>a[0]-b[0]);c.o=new Float32Array(E.flatMap(e=>e.slice(1,5)));c.q=new Float32Array(E.flatMap(e=>e.slice(5)));const o=new T.InstancedBufferAttribute(c.o,4),q=new T.InstancedBufferAttribute(c.q,2),a=inst(CARD,o,q,imat),b=inst(SHAD,o,q,smat);b.renderOrder=3;c.m.push([a,b])}
  for(const p of c.m)for(const m of p)scene.add(m);return c};

// ---------- Häuser ----------
const house=()=>{const p=[],s=[],ix=[];const quad=(a,b,c,d,n,k)=>{const i=p.length/3;p.push(...a,...b,...c,...d);for(let j=0;j<4;j++)s.push(...n,k);ix.push(i,i+1,i+2,i,i+2,i+3)};
  const e=.62;quad([-.5,-.6,.5],[.5,-.6,.5],[.5,e,.5],[-.5,e,.5],[0,0,1],0);quad([.5,-.6,-.5],[-.5,-.6,-.5],[-.5,e,-.5],[.5,e,-.5],[0,0,-1],0);
  quad([.5,-.6,.5],[.5,-.6,-.5],[.5,e,-.5],[.5,e,.5],[1,0,0],0);quad([-.5,-.6,-.5],[-.5,-.6,.5],[-.5,e,.5],[-.5,e,-.5],[-1,0,0],0);
  for(const z of[.5,-.5])quad([-.5,e,z],[.5,e,z],[0,1,z],[0,1,z],[0,0,Math.sign(z)],0);
  for(const x of[1,-1]){quad([x*.64,e-.09,.66],[x*.64,e-.09,-.66],[0,1.05,-.66],[0,1.05,.66],[x*.55,.83,0],1);quad([x*.64,e-.13,.66],[x*.64,e-.13,-.66],[0,1.0,-.66],[0,1.0,.66],[-x*.3,-.9,0],2)}
  return pack(p,s,ix)};
const HC=400,hcells=new Map();
const buildHouses=()=>{HOUSE=house();hmat=mat(`in vec4 s,o,q;out vec3 vP,vN,vL;out float vK,vS;out vec2 vD;void main(){float c=cos(q.x),i=sin(q.x);mat2 r=mat2(c,i,-i,c);vec3 d=vec3(q.y,q.z,o.w);vec3 p=position*d;p.xz=r*p.xz;vP=o.xyz+p;vec3 n=s.xyz;n.xz=r*n.xz;vN=n;vL=position;vK=s.w;vS=q.w;vD=vec2(abs(s.z)>.5?q.y:o.w,q.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  `in vec3 vP,vN,vL;in float vK,vS;in vec2 vD;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing&&vK>1.5)n=-n;vec2 l=lit(vP.xz);float d=distance(vP,uCam);vec3 a,e=vec3(0.);
    float g=texture(uNoise,vP.xz*.21+vP.y*.17).b;
    if(vK>.5){a=vS<.45?vec3(.17,.075,.045):vS<.8?vec3(.10,.08,.07):vec3(.16,.155,.15);a*=(.6+.8*g);if(vK>1.5)a*=.4;}
    else{bool hotel=vD.y>13.;vec3 wood=mix(vec3(.10,.055,.030),vec3(.20,.115,.060),fract(vS*7.)),pl=mix(vec3(.62,.58,.50),vec3(.56,.47,.33),fract(vS*5.));
      float y=vL.y*vD.y;a=(hotel||y<2.9)?pl:wood*(.75+.4*step(.18,fract(y*3.)));
      vec2 w=vec2((abs(vN.x)+abs(vN.z)>0.?(abs(vL.x)>.499?vL.z:vL.x):0.)*vD.x,y);vec2 k=vec2(fract(w.x/2.7+.5)-.5,fract(w.y/2.9)-.5);vec2 id=floor(vec2(w.x/2.7+.5,w.y/2.9));
      if(abs(k.x)<.19&&abs(k.y+.02)<.24&&y>.2&&vL.y<.8&&abs(w.x)<vD.x*.5-.9){a=vec3(.05,.06,.075);if(fract(sin(dot(id,vec2(12.9,78.2))+vS*91.)*4375.)<.42)e=vec3(1.5,.85,.32)*.8;}
      a*=.8+.35*g;}
    vec3 c=a*(SUNC*max(dot(n,uSun),0.)*l.x+ambient(n)*l.y)+e;O=vec4(tone(haze(c,vP)),1.);}`,{p:{side:T.DoubleSide}})};
const makeHouses=(cx,cz)=>{const A=[],Q=[],n=17,st=HC/n;let lo=9e9,hi=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=cx*n+i,b=cz*n+j,r1=hash(a+51,b+3),r2=hash(a+5,b+917),r3=hash(a+77,b+77),r4=hash(a+1201,b+45),x=(a+.25+r1*.5)*st,z=(b+.25+r2*.5)*st;
    if(Math.abs(x)>HALF-30||Math.abs(z)>HALF-30||mAt(BUI,x,z)<.42||r3>.86||mAt(WAT,x,z)>.05)continue;
    const h=hAt(x,z);if(h>2400)continue;let dens=0;for(let k=0;k<6;k++)dens+=mAt(BUI,x+Math.cos(k*1.047)*70,z+Math.sin(k*1.047)*70);
    const big=h<700&&dens>4.6&&r4>.72,w=big?14+r1*6:8.5+r1*4,dp=big?20+r2*10:9.5+r2*5,ht=big?17+r3*8:8.2+r3*3,gx=hAt(x+6,z)-hAt(x-6,z),gz=hAt(x,z+6)-hAt(x,z-6);
    A.push(x,h-.3,z,dp);Q.push(Math.hypot(gx,gz)>1?Math.atan2(gx,-gz):Math.round(r4*4)*PI/2+.5,w,ht,r4);lo=Math.min(lo,h);hi=Math.max(hi,h)}
  const c={m:[],b:new T.Box3(new V3(cx*HC-20,lo-20,cz*HC-20),new V3((cx+1)*HC+20,hi+30,(cz+1)*HC+20)),x:(cx+.5)*HC,z:(cz+.5)*HC};
  if(A.length){const m=inst(HOUSE,new T.InstancedBufferAttribute(new Float32Array(A),4),new T.InstancedBufferAttribute(new Float32Array(Q),4),hmat),b=inst(SHAD,m.geometry.attributes.o,m.geometry.attributes.q,hsmat);b.renderOrder=3;c.m.push([m,b]);scene.add(m,b)}return c};
const stream=(map,size,rad,make,budget)=>{const cx=Math.floor(cam.position.x/size),cz=Math.floor(cam.position.z/size),r=Math.ceil(rad/size),want=[];
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const d=Math.hypot(i,j)*size;if(d>rad+size)continue;const k=(cx+i)+','+(cz+j);if(!map.has(k))want.push([d,cx+i,cz+j,k])}
  want.sort((a,b)=>a[0]-b[0]);for(const w of want.slice(0,budget))map.set(w[3],make(w[1],w[2]));
  for(const[k,c]of map){const d=Math.hypot(c.x-cam.position.x,c.z-cam.position.z);if(d>rad+size*2.2){for(const p of c.m)for(const m of new Set(p)){scene.remove(m);m.geometry.deleteAttribute('position').deleteAttribute('s').setIndex(null);m.geometry.dispose()}map.delete(k);continue}
    const vis=d<rad+size&&FR.intersectsBox(c.b);for(const p of c.m){p[0].visible=vis;p[1].visible=vis&&d<760+size*.5;if(c.tree)p[0].geometry.instanceCount=d<900?c.n:Math.ceil(c.n*mix(.62,.36,clamp((d-900)/1500,0,1)))}}
  return want.length};

// ---------- Wasserfälle im Lauterbrunnental ----------
const buildFalls=()=>{const cand=[];
  for(let z=1100;z<6600;z+=40)for(const dir of[1,-1])for(let x=-7600;x<-3200;x+=30){const a=hAt(x,z),b=hAt(x+dir*170,z);if(a-b>215&&b<1050&&a<1500)cand.push([a-b,x,z,dir])}
  cand.sort((a,b)=>b[0]-a[0]);const pick=[];for(const c of cand)if(pick.length<6&&pick.every(p=>Math.hypot(p[1]-c[1],p[2]-c[2])>650))pick.push(c);
  const p=[],uv=[],ix=[];for(const[,x,z,dir]of pick){const n=16,base=p.length/3;let len=0;for(let i=0;i<=n;i++){const xx=x+dir*(i/n*190-10),h=Math.max(hAt(xx,z),hAt(xx,z-9),hAt(xx,z+9))+5,w=8+i*1.5;if(i)len+=Math.abs(h-p[p.length-2]);p.push(xx,h,z-w,xx,h,z+w);uv.push(0,len,1,len);if(i)ix.push(base+i*2-2,base+i*2-1,base+i*2,base+i*2,base+i*2-1,base+i*2+1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const m=new T.Mesh(g,mat('out vec3 vP;out vec2 vU;void main(){vU=uv;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',`in vec3 vP;in vec2 vU;void main(){float a=texture(uNoise,vec2(vU.x*.10,vU.y*.0035-uT*.055)).b,b=texture(uNoise,vec2(vU.x*.32,vU.y*.012-uT*.12)).b;float e=1.-abs(vU.x*2.-1.);
    vec2 l=lit(vP.xz);O=vec4(tone(haze(vec3(.85,.9,.97)*(ambient(vec3(0.,1.,0.))*1.5+SUNC*.3*l.x),vP)),smoothstep(.05,.5,e*(.35+a*.7+b*.5)-.12)*.92);}`,{p:{transparent:true,depthWrite:false,side:T.DoubleSide}}));m.renderOrder=4;m.frustumCulled=false;scene.add(m);return pick};

// ---------- Drohne ----------
const drone=new T.Group(),rotors=[];
const buildDrone=()=>{
  const M=(c,r=.45,m=.3,e=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,emissive:e}),dark=M(0x1d2024),lite=M(0x8b9096,.42,.25),yel=M(0x33373c,.3,.5);
  const add=(g,m,x,y,z,f)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);f&&f(o);drone.add(o);return o};
  const shell=new T.SphereGeometry(1,28,18);add(shell,lite,0,.05,0,o=>o.scale.set(.24,.12,.46));add(shell,dark,0,-.02,.02,o=>o.scale.set(.225,.12,.43));add(new T.BoxGeometry(.13,.025,.4),yel,0,.158,.04);
  add(new T.SphereGeometry(.085,18,14),dark,0,-.11,-.38);add(new T.CylinderGeometry(.045,.045,.05,18),M(0x0a1424,.08,.6),0,-.11,-.46,o=>o.rotation.x=PI/2);
  const disc=new T.CircleGeometry(.37,40),dm=new T.MeshBasicMaterial({color:0xdfe6ee,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false}),bl=new T.BoxGeometry(.72,.008,.045);
  for(const[x,z]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const ax=x*.56,az=z*.5;
    add(new T.CylinderGeometry(.03,.042,.62,10),lite,ax*.56,.05,az*.62,o=>{o.quaternion.setFromUnitVectors(new V3(0,1,0),new V3(ax,.03,az*.86).normalize())});
    add(new T.CylinderGeometry(.062,.055,.13,16),dark,ax,.10,az);add(disc,dm,ax,.185,az,o=>o.rotation.x=-PI/2);const b=add(bl,dark,ax,.18,az);rotors.push(b);
    add(new T.CylinderGeometry(.018,.012,.2,8),dark,ax,-.06,az);
    add(new T.SphereGeometry(.022,8,8),new T.MeshBasicMaterial({color:z<0?0xffffff:x<0?0xff3020:0x30ff60}),ax,.02,az+z*.05)}
  drone.scale.setScalar(1.15);scene.add(drone);
  const es=new T.Scene(),em=mat('out vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}','in vec3 vD;void main(){vec3 d=normalize(vD);O=vec4(d.y<0.?mix(sky(vec3(d.x,.02,d.z))*.5,vec3(.05,.07,.04),min(1.,-d.y*4.)):sky(d),1.);}',{p:{side:T.BackSide}});es.add(new T.Mesh(new T.SphereGeometry(10,32,16),em));const pm=new T.PMREMGenerator(R);scene.environment=pm.fromScene(es,0,.1,100).texture;scene.environmentIntensity=.8;pm.dispose();
  const L=new T.DirectionalLight(0xffc890,3.6);L.position.copy(SUN);scene.add(L,new T.HemisphereLight(0xa9c4ee,0x5a4a35,.4))};

// ---------- Strecke ----------
const rings=[];let beam;
const ROUTE=[[46.683,7.868,110],[46.6625,7.8655,70],[46.648,7.878,70],[46.634,7.900,70],[46.612,7.909,80],[46.594,7.9085,90],[46.575,7.9095,70],[46.556,7.906,110],[46.566,7.937,120],[46.5853,7.9612,60],[46.5835,7.9985,160],[46.606,8.028,120],[46.624,8.036,90],[46.645,8.018,90],[46.672,8.003,70],[46.702,7.972,60],[46.699,7.915,30],[46.686,7.870,70]];
const PLACES=[['Interlaken',46.6855,7.8632],['Wilderswil',46.6645,7.863],['Zweilütschinen',46.634,7.9],['Lauterbrunnen',46.594,7.9085],['Stechelberg',46.55,7.904],['Trümmelbachtal',46.572,7.9095],['Wengernalp',46.572,7.942],['Kleine Scheidegg',46.5853,7.9612],['Eiger Nordwand',46.5825,7.9985],['Grindelwald',46.6242,8.0414],['Bussalp',46.648,8.015],['Faulhorn',46.6748,7.9999],['Brienzersee',46.701,7.945],['Unterseen',46.69,7.85]].map(([n,a,o])=>[n,...ll(a,o)]);
const PEAKS=[['Eiger 3967 m',2252,2961],['Mönch 4110 m',1635,5114],['Jungfrau 4158 m',-1136,7529],['Schreckhorn 4078 m',10877,1595],['Wetterhorn 3690 m',10693,-3919],['Schilthorn 2970 m',-10798,5219],['Männlichen',-2632,-1083],['Interlaken',-8632,-9065],['Grindelwald',4995,-2225],['Wengen',-4116,-466],['Mürren',-6413,4982],['Lauterbrunnen',-5127,1188]];
const place=(x,z)=>PLACES.reduce((b,p)=>{const d=Math.hypot(p[1]-x,p[2]-z);return d<b[1]?[p[0],d]:b},['',9e9])[0];
const buildRings=()=>{
  const cu=new T.CatmullRomCurve3(ROUTE.map(([a,o,h])=>{const[x,z]=ll(a,o);return new V3(x,h,z)}),false,'centripetal'),n=700,P=cu.getSpacedPoints(n),ds=cu.getLength()/n;
  const y=P.map(p=>hAt(p.x,p.z)+Math.max(p.y,30));for(let i=1;i<=n;i++)y[i]=Math.max(y[i],y[i-1]-ds*.33);for(let i=n-1;i>=0;i--)y[i]=Math.max(y[i],y[i+1]-ds*.33);
  const g=new T.TorusGeometry(26,1.1,12,64),K=34;
  for(let k=1;k<=K;k++){const i=Math.round(k/K*n),a=P[Math.max(0,i-4)],b=P[Math.min(n,i+4)],m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,toneMapped:false}));m.position.set(P[i].x,y[i],P[i].z);m.lookAt(b.x+P[i].x-a.x,y[i],b.z+P[i].z-a.z);m.renderOrder=3;scene.add(m);rings.push(m)}
  START.set(P[0].x,y[0],P[0].z);const v=rings[0].position;startYaw=Math.atan2(-(v.x-START.x),-(v.z-START.z));
  beam=new T.Mesh(new T.CylinderGeometry(3,3,900,12,1,true).translate(0,467,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'varying float h;void main(){h=(position.y-17.)/900.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float h;void main(){gl_FragColor=vec4(1.,.75,.1,.42*pow(1.-h,2.));}'}));beam.renderOrder=7;beam.frustumCulled=false;scene.add(beam)};

// ---------- Zustand ----------
const START=new V3();let startYaw=0;
const S={run:false,race:true,next:0,t:0,yaw:0,speed:0,fpv:false,pos:new V3(),v:new V3(),att:new T.Quaternion(),raw:.5,power:.5};
const store={get(k){try{return localStorage.getItem('alpendrohne-'+k)}catch{return null}},set(k,v){try{localStorage.setItem('alpendrohne-'+k,v)}catch{}}};
S.fpv=store.get('cam')==='fpv';let keys=false,sound=store.get('snd')!=='0';
const reset=()=>{S.pos.copy(START);S.yaw=startYaw;S.speed=0;S.v.set(0,0,0);S.att.setFromAxisAngle(Y,startYaw);setPower(.5);S.next=0;S.t=0;camReady=false};
let toastT=0;const toast=(t,ms=1600)=>{$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),ms)};
const time=t=>Math.floor(t/60)+':'+String((t%60).toFixed(1)).padStart(4,'0').replace('.',',');

// ---------- Eingabe ----------
const Y=new V3(0,1,0),X=new V3(1,0,0),key={},Qn=()=>new T.Quaternion();let sensor=0;
// Lage des Handys (Gerät -> Welt), umgerechnet in die Achsen des Spiels
const qs=Qn(),q0=Qn(),qa=Qn(),qy=Qn(),qt=Qn(),eu=new T.Euler(),kb={p:0,r:0,y:0};
addEventListener('deviceorientation',e=>{if(e.beta==null||e.gamma==null)return;const r=PI/180;eu.set(e.beta*r,e.gamma*r,(e.alpha||0)*r,'ZXY');qt.setFromEuler(eu);qs.set(qt.x,qt.z,-qt.y,qt.w);sensor=performance.now()});
const yawOf=q=>2*Math.atan2(q.y,q.w);
// Die aktuelle Haltung gilt als waagrecht, Blickrichtung bleibt
const calibrate=()=>{q0.copy(qs).invert();const a=(screen.orientation?.angle??self.orientation??0)*PI/180,v=new V3(Math.cos(a),0,Math.sin(a)).applyQuaternion(qs);qa.setFromAxisAngle(Y,Math.atan2(-v.z,v.x));kb.p=kb.r=0;kb.y=yawOf(S.att);qy.setFromAxisAngle(Y,kb.y)};
const attitude=dt=>{ // Drehung des Handys seit dem Nullpunkt, 1:1 auf die Drohne
  if(!keys){qt.copy(qa).invert().multiply(qs).multiply(q0).multiply(qa).premultiply(qy);S.att.slerp(qt,1-Math.exp(-dt*26))}
  else{const g=(a,b)=>(key[a]?1:0)-(key[b]?1:0),e=1-Math.exp(-dt*5);kb.p=mix(kb.p,(g('ArrowDown','ArrowUp'))*.7,e);kb.r=mix(kb.r,g('ArrowLeft','ArrowRight')*.7,e);kb.y+=g('KeyA','KeyD')*dt*1.5;eu.set(kb.p,kb.y,kb.r,'YXZ');S.att.setFromEuler(eu);const p=g('KeyW','KeyS');if(p)setPower(clamp(S.raw+p*dt*.7,0,1))}
  S.yaw=yawOf(S.att)};
addEventListener('keydown',e=>{if(e.code==='Escape'&&S.run)return pause();if(S.run&&/^(Arrow|Space)/.test(e.code))e.preventDefault();key[e.code]=1});addEventListener('keyup',e=>key[e.code]=0);
const release=()=>{for(const k in key)key[k]=0;pid=null};addEventListener('blur',()=>release());
// Leistung: irgendwo auf dem Bildschirm hoch oder runter wischen
let pid=null,py=0,p0=0;const setPower=v=>{S.raw=v;S.power=Math.abs(v-.5)<.04?.5:v;$('fill').style.height=S.power*100+'%';$('pct').textContent=S.power===.5?'Schwebt':Math.round(S.power*100)+' %'};
cv.onpointerdown=e=>{if(!S.run||pid!==null)return;pid=e.pointerId;cv.setPointerCapture(pid);py=e.clientY;p0=S.power;S.raw=p0};
cv.onpointermove=e=>{if(e.pointerId!==pid)return;setPower(clamp(p0-(e.clientY-py)/Math.min(300,cv.clientHeight*.6),0,1))};
cv.onpointerup=cv.onpointercancel=e=>{if(e.pointerId===pid)pid=null};
document.addEventListener('gesturestart',e=>e.preventDefault());

// Bewegungssensor freischalten
let perms=null,pstate='';const look=async()=>{try{pstate=perms?String(await perms.state('motion')):''}catch{pstate=''}};
self.claude?.use?.('permissions').then(async p=>{perms=p;await look()}).catch(()=>{});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const motion=async()=>{if(sensor)return 'ok';
  if(perms&&pstate==='unavailable')return 'none';
  try{
    if(perms&&pstate!=='granted'){$('msg').textContent='Erlaube den Zugriff auf Bewegung. Lädt die Seite danach neu, tippe noch einmal auf deinen Flug.';await perms.request(['motion']);await look()}
    const E=[self.DeviceOrientationEvent,self.DeviceMotionEvent].filter(x=>x?.requestPermission),r=await Promise.all(E.map(x=>x.requestPermission()));
    if(r.includes('denied'))return 'denied';
  }catch{if(pstate==='granted')return 'again';return 'none'}
  for(let i=0;i<12&&!sensor;i++)await wait(100);return sensor?'ok':'none'};

// ---------- Ton ----------
let AC,hum,wind,hg,wg;
const audio=()=>{if(!sound)return;try{if(!AC){AC=new(self.AudioContext||self.webkitAudioContext)();const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=900;hg=AC.createGain();hg.gain.value=0;hum=[1,1.015,2.02].map(m=>{const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=95*m;o.connect(f);o.start();o.m=m;return o});f.connect(hg).connect(AC.destination);
  const b=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<d.length;i++){v=v*.97+(Math.random()*2-1)*.03;d[i]=v*6}const s=AC.createBufferSource();s.buffer=b;s.loop=true;wind=AC.createBiquadFilter();wind.type='bandpass';wind.frequency.value=400;wg=AC.createGain();wg.gain.value=0;s.connect(wind).connect(wg).connect(AC.destination);s.start()}
  AC.resume().catch(()=>{})}catch{AC=null}};
const ding=(f=880)=>{if(!AC||!sound)return;[f,f*1.5].forEach((q,i)=>{const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+i*.09;o.frequency.value=q;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.5);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+.55)})};

// ---------- Menü ----------
const labelOpts=()=>{$('cam').textContent='Kamera: '+(S.fpv?'Drohnensicht':'Verfolger');$('snd').textContent='Ton: '+(sound?'an':'aus')};
const HELP=()=>'Die Drohne dreht sich genau wie dein Handy. Kippen lässt sie in diese Richtung fliegen. Mit einem Finger hoch oder runter wischen ändert nur die Leistung.';
$('cam').onclick=()=>{S.fpv=!S.fpv;store.set('cam',S.fpv?'fpv':'chase');labelOpts()};
$('snd').onclick=()=>{sound=!sound;store.set('snd',sound?'1':'0');labelOpts();if(!sound)AC?.suspend()};
let paused=false,busy=false;
const go=async race=>{if(busy)return;busy=true;audio();const why=await motion();busy=false;
  if(why==='again'){$('msg').textContent='Tippe noch einmal auf deinen Flug.';return}
  if(why!=='ok'&&(navigator.maxTouchPoints>0||why==='denied')){$('msg').textContent=why==='denied'?'Der Bewegungssensor wurde abgelehnt. Schließe Safari ganz, öffne die Seite neu und tippe auf „Erlauben“.':'Hier kommen keine Sensordaten an. Öffne die Seite auf dem iPhone in Safari, nicht in der Claude-App.';return}
  keys=why!=='ok';if(!(paused&&S.race===race)){S.race=race;reset()}
  calibrate();paused=false;S.run=true;$('menu').hidden=true;$('hud').hidden=false;navigator.wakeLock?.request('screen').catch(()=>{});
  toast(keys?'Pfeile kippen, A und D drehen, W und S Leistung':S.t?'Weiter geht es':'Diese Haltung ist jetzt waagrecht',2600)};
const pause=()=>{S.run=false;paused=true;release();AC?.suspend();$('menu').hidden=false;$('hud').hidden=true;$('race').textContent=S.race?'Weiterfliegen':'Ringstrecke fliegen';$('free').textContent=S.race?'Frei fliegen':'Weiterfliegen';$('msg').textContent='Beim Weiterfliegen gilt deine Haltung wieder als waagrecht.'};
$('race').onclick=()=>go(true);$('free').onclick=()=>go(false);$('pause').onclick=pause;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.run)pause()});

// ---------- Schleife ----------
const FR=new T.Frustum(),PM=new T.Matrix4(),camP=new V3(),tmp=new V3(),tmp2=new V3(),LOOK=new V3();let camReady=false,lookY=0;
const floorAt=(x,z)=>hAt(x,z)+4+20*smooth(.35,.7,mAt(FOR,x,z))+9*smooth(.3,.6,mAt(BUI,x,z));
const up=new V3(),ac=new V3(),nrm=new V3(),GR=22;let camYaw=0;
const fly=dt=>{attitude(dt);const p=S.pos,v=S.v;up.copy(Y).applyQuaternion(S.att);
  // Schub entlang der Drohnenachse, Schwerkraft, Luftwiderstand. Bei 50 % hält sie auch geneigt etwa die Höhe.
  const hov=GR*(up.y>0?1/Math.max(up.y,.45):1),th=S.power<.5?hov*S.power*2:hov+(S.power-.5)*2*46,sp=v.length();
  ac.copy(up).multiplyScalar(th);ac.y-=GR;ac.addScaledVector(v,-(.07+.0021*sp));ac.y-=v.y*.5;
  const E=HALF-700;for(const k of['x','z']){const o=Math.abs(p[k])-E;if(o>0){ac[k]-=Math.sign(p[k])*o*.35;toast('Ende der Karte, bitte umdrehen',900)}}
  if(p.y>5000)ac.y-=(p.y-5000)*.2;v.addScaledVector(ac,dt);p.addScaledVector(v,dt);p.x=clamp(p.x,-HALF+60,HALF-60);p.z=clamp(p.z,-HALF+60,HALF-60);
  const f=floorAt(p.x,p.z);if(p.y<f){nrm.set(floorAt(p.x-6,p.z)-floorAt(p.x+6,p.z),12,floorAt(p.x,p.z-6)-floorAt(p.x,p.z+6)).normalize();const n=v.dot(nrm);if(n<0)v.addScaledVector(nrm,-n*1.12);v.multiplyScalar(Math.exp(-dt*.5));p.y=f-p.y>12?f-12:mix(p.y,f,1-Math.exp(-dt*14))}
  S.speed=v.length();
  if(S.race){if(S.next<rings.length){if(S.next)S.t+=dt;const r=rings[S.next];if(p.distanceTo(r.position)<30+S.speed*dt){S.next++;ding(660+S.next*14);
      if(S.next===rings.length){const b=+store.get('best2')||0;if(!b||S.t<b)store.set('best2',S.t.toFixed(2));toast((!b||S.t<b?'Neue Bestzeit: ':'Geschafft: ')+time(S.t),6000)}else toast(S.next===1?'Die Zeit läuft':S.next+' / '+rings.length,900)}}}};
const camera=dt=>{const p=S.pos,portrait=cam.aspect<1,fv=mix(portrait?74:62,portrait?86:78,smooth(40,150,S.speed));cam.fov=mix(cam.fov,fv,1-Math.exp(-dt*3));
  drone.position.copy(p);drone.quaternion.copy(S.att);
  if(S.fpv){drone.visible=false;cam.position.copy(p);cam.quaternion.copy(S.att).multiply(qt.setFromAxisAngle(X,.30));camReady=false}
  else{drone.visible=true;const d=portrait?6.4:5.2;if(!camReady){camYaw=S.yaw;camReady=true}let e=S.yaw-camYaw;e=Math.atan2(Math.sin(e),Math.cos(e));camYaw+=e*(1-Math.exp(-dt*6));
    camP.set(Math.sin(camYaw)*d,1.7-clamp(S.v.y*.014,-1,1),Math.cos(camYaw)*d);cam.position.copy(p).add(camP);cam.position.y=Math.max(cam.position.y,hAt(cam.position.x,cam.position.z)+1.6);
    LOOK.copy(p).addScaledVector(camP,-3.2);LOOK.y=p.y+.55-(portrait?.9:.2)+clamp(S.v.y*.03,-3,3);cam.up.copy(Y);cam.lookAt(LOOK)}
  cam.updateProjectionMatrix();cam.updateMatrixWorld()};
const labels=PEAKS.map(([n,x,z])=>{const e=document.createElement('span');e.textContent=n;e.hidden=true;$('labels').append(e);return{e,x,z,n,vis:false}});let lt=0;
const drawLabels=now=>{const W=cv.clientWidth,Hh=cv.clientHeight,chk=now-lt>400;if(chk)lt=now;
  for(const l of labels){tmp.set(l.x,l.y,l.z);const d=tmp.distanceTo(cam.position);if(chk){l.vis=d>500&&d<15000;if(l.vis)for(let i=1;i<46;i++){const t=i/46;if(hAt(mix(cam.position.x,l.x,t),mix(cam.position.z,l.z,t))>mix(cam.position.y,l.y+25,t)+6){l.vis=false;break}}}
    tmp.project(cam);const on=l.vis&&tmp.z<1&&Math.abs(tmp.x)<.98&&Math.abs(tmp.y)<.95&&!(tmp.x<-.1&&tmp.y>.45)&&!(tmp.x>.45&&tmp.y>.7);if(l.e.hidden===on)l.e.hidden=!on;if(on)l.e.style.transform=`translate(${(tmp.x*.5+.5)*W}px,${(-tmp.y*.5+.5)*Hh}px) translateY(-100%)`}};
let hudT=0;const hud=now=>{const show=S.race&&S.next<rings.length;rings.forEach((r,i)=>{r.visible=S.race&&i>=S.next&&i<S.next+4&&(S.run||paused);const a=i===S.next;r.material.color.set(a?0xffc814:0xffffff);r.material.opacity=a?1:.45;r.scale.setScalar(a?1+Math.sin(now*.005)*.05:1)});beam.visible=show&&(S.run||paused);
  if(show)beam.position.copy(rings[S.next].position);
  if(show){const r=rings[S.next].position,a=Math.atan2(-(r.x-S.pos.x),-(r.z-S.pos.z))-S.yaw;$('arrow').style.transform=`rotate(${-a}rad)`;$('arrow').style.opacity=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.35?0:1}
  if(now-hudT<120)return;hudT=now;$('arrow').style.display=show?'':'none';
  if(show){const r=rings[S.next].position,d=r.distanceTo(S.pos);$('gname').textContent=place(r.x,r.z);$('gdist').textContent=(d>1000?(d/1000).toFixed(1).replace('.',',')+' km':Math.round(d/10)*10+' m')+(Math.abs(r.y-S.pos.y)>40?(r.y>S.pos.y?', höher':', tiefer'):'')}
  else{$('gname').textContent=S.race?'Ziel erreicht':place(S.pos.x,S.pos.z);$('gdist').textContent=S.race?time(S.t):Math.round(S.pos.y)+' m ü. M.'}
  $('num').textContent=Math.round(Math.abs(S.speed)*3.6)+' km/h · '+Math.round(S.pos.y-hAt(S.pos.x,S.pos.z))+' m über Boden'+(S.race&&S.next<rings.length?' · '+S.next+'/'+rings.length+' · '+time(S.t):'')};
let pr=1,slow=0,fast=0,W=0,HH=0;
const resize=()=>{const w=cv.clientWidth||innerWidth,h=cv.clientHeight||innerHeight;if(w===W&&h===HH)return;W=w;HH=h;R.setPixelRatio(pr);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
const setPR=v=>{pr=v;W=0;resize()};
let last=0,ready=false,fc=0;
const render=(now,dt)=>{U.uT.value=now*.001;U.uCam.value.copy(cam.position);FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const c of chunks){const v=FR.intersectsBox(c.b);c.m.visible=v;if(v){const d=c.b.distanceToPoint(cam.position);c.m.geometry=c.geos[d<1500?0:d<4200?1:d<9000?2:3]}}
  stream(cells,TC,TR,makeCell,7);gatherNear();stream(hcells,HC,4200,makeHouses,3);
  rotors.forEach((r,i)=>r.rotation.y+=dt*(i%3?47:-47));R.render(scene,cam)};
const tick=now=>{requestAnimationFrame(tick);if(!ready)return;const raw=(now-last)/1000,dt=Math.min(.05,raw);last=now;resize();
  if(S.run){fly(dt);camera(dt)}else if(!paused){ // Vorschauflug hinter dem Menü
    const a=now*.000018+.35;const x=-1500+Math.cos(a)*700,z=-1300+Math.sin(a)*700;S.pos.set(x,Math.max(hAt(x,z)+260,2350),z);drone.visible=false;cam.position.copy(S.pos);cam.up.set(0,1,0);cam.aspect<1?cam.lookAt(1500,2250,3700):cam.lookAt(5200,2750,2500);cam.fov=cam.aspect<1?70:58;cam.updateProjectionMatrix();cam.updateMatrixWorld()}
  render(now,dt);hud(now);if(S.run)drawLabels(now);
  if(AC&&sound&&S.run){const t=AC.currentTime,v=clamp(Math.abs(S.speed)/150,0,1);hum.forEach(o=>o.frequency.setTargetAtTime((60+v*50+S.power*70)*o.m,t,.12));hg.gain.setTargetAtTime(.016+v*.012,t,.15);wg.gain.setTargetAtTime(.03+v*.3,t,.3);wind.frequency.setTargetAtTime(260+v*900,t,.3)}
  // Auflösung an das Gerät anpassen
  if(raw<.3&&++fc>60){if(raw>.026)slow++;else slow=Math.max(0,slow-.5);fast=raw<.0185?fast+1:0;const mx=Math.min(devicePixelRatio||1,2);if(slow>45&&pr>.8){setPR(Math.max(.8,pr-.25));slow=0;fast=-900}else if(fast>500&&pr<mx){setPR(Math.min(mx,pr+.25));fast=0}}};

(async()=>{try{
  const B={};await Promise.all(Object.entries(FILES).map(async([n,p])=>B[n]=await load(p)));
  $('msg').textContent='Gelände wird aufgebaut …';await wait(30);
  H=heights(B.height,N);OH=heights(B.outer,ON);const m=pixels(B.mask,N,N);FOR=new Uint8Array(N*N);BUI=new Uint8Array(N*N);WAT=new Uint8Array(N*N);for(let i=0;i<N*N;i++){FOR[i]=m[i*4];BUI[i]=m[i*4+1];WAT[i]=m[i*4+2]}
  U.uH.value=dtex(H,N,T.RedFormat,T.FloatType);U.uLight.value=itex(B.light);U.uNoise.value=noiseTex();await wait(0);
  buildTerrain(B,{o:normals(OH,ON,OSIZE/ON)});buildSky();buildTrees(B);buildHouses();const falls=buildFalls();buildDrone();buildRings();for(const l of labels)l.y=hAt(l.x,l.z)+12;
  setPR(Math.min(devicePixelRatio||1,1.75));last=performance.now();ready=true;requestAnimationFrame(tick);
  self.spiel={S,calibrate,setPower,cam,R,rings,falls,hAt,ll,reset,go,camera,place,setPR,cells,hcells};
  $('bar').hidden=true;for(const i of['race','free','opts'])$(i).hidden=false;labelOpts();const b=+store.get('best2');$('msg').textContent=HELP()+(b?' Bestzeit: '+time(b)+'.':'');
}catch(e){console.error(e);$('msg').textContent='Das Laden hat nicht geklappt. Prüfe die Verbindung und lade die Seite neu.'}})();
