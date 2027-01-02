'use strict';
if(!window.THREE)document.getElementById('load').textContent='인터넷 연결을 확인하고 새로고침해 주세요';
else{
/* ========== 1. 바오 몸 설계 (좌표: y 위, z 앞, x 바오의 왼쪽 / 단위 1 = 약 10cm) ========== */
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const HC=[0,2.02,.98];                                   // 머리 중심
const H=(x,y,z)=>[HC[0]+x,HC[1]+y,HC[2]+z];
let BONES={};                                           // 이름 -> {p:부모, a:시작, b:끝}
const PRIM=[];                                            // {bone, tag, type, ...}
const bone=(n,p,a,b)=>BONES[n]={p,a,b};
const cone=(n,tag,a,b,r1,r2)=>PRIM.push({n,tag,t:0,a,b,r1,r2});
const ell=(n,tag,c,r,rz=0)=>PRIM.push({n,tag,t:1,c,r,cz:Math.cos(rz),sz:Math.sin(rz)});

bone('pelvis',null,[0,1.36,-.62],[0,1.36,-.3]);
bone('waist','pelvis',[0,1.37,-.30],[0,1.37,.02]);
bone('chest','waist',[0,1.36,.04],[0,1.38,.6]);
bone('neck','chest',[0,1.50,.60],[0,1.76,.84]);
bone('head','neck',[0,1.84,.86],[0,2.1,1.1]);
ell('pelvis','rump',[0,1.35,-.76],[.29,.33,.36]);
ell('waist','body',[0,1.37,-.22],[.275,.30,.46]);
ell('chest','body',[0,1.33,.24],[.31,.37,.42]);
ell('chest','bust',[0,1.37,.56],[.285,.33,.29]);
cone('neck','neck',[0,1.48,.60],[0,1.80,.84],.30,.255);
ell('head','head',H(0,.06,-.03),[.335,.31,.33]);
ell('head','head',H(0,-.18,.04),[.315,.225,.27]);
cone('head','muzzle',H(0,-.24,.16),H(0,-.235,.365),.20,.145);
for(const s of[1,-1]){
  const S=s>0?'L':'R';
  ell('head','muzzle',H(s*.155,-.28,.15),[.17,.165,.18]);
  bone('ear'+S,'head',H(s*.29,.09,-.05),H(s*.50,-.34,-.03));
  ell('ear'+S,'ear',H(s*.425,-.10,-.035),[.082,.235,.175],s*.46);
  bone('arm'+S,'chest',[s*.20,1.20,.46],[s*.235,.76,.38]);
  bone('fore'+S,'arm'+S,[s*.235,.76,.38],[s*.25,.24,.44]);
  bone('hand'+S,'fore'+S,[s*.25,.24,.44],[s*.255,.10,.64]);
  cone('arm'+S,'leg',[s*.19,1.20,.45],[s*.235,.76,.38],.185,.13);
  cone('fore'+S,'leg',[s*.235,.76,.38],[s*.25,.24,.44],.125,.092);
  ell('hand'+S,'paw',[s*.255,.115,.53],[.118,.092,.155]);
  bone('thigh'+S,'pelvis',[s*.17,1.25,-.76],[s*.235,.84,-.62]);
  bone('shank'+S,'thigh'+S,[s*.235,.84,-.62],[s*.25,.43,-.945]);
  bone('foot'+S,'shank'+S,[s*.25,.43,-.945],[s*.255,.12,-.88]);
  cone('thigh'+S,'thigh',[s*.155,1.22,-.76],[s*.235,.85,-.645],.265,.165);
  cone('shank'+S,'leg',[s*.235,.83,-.645],[s*.25,.43,-.925],.155,.094);
  cone('foot'+S,'leg',[s*.25,.43,-.925],[s*.255,.16,-.885],.092,.088);
  ell('foot'+S,'paw',[s*.255,.112,-.82],[.114,.09,.17]);
}
bone('tail1','pelvis',[0,1.55,-1.02],[0,1.78,-1.22]);
bone('tail2','tail1',[0,1.78,-1.22],[0,2.0,-1.24]);
bone('tail3','tail2',[0,2.0,-1.24],[0,2.2,-1.12]);
cone('tail1','tail',[0,1.52,-.98],[0,1.78,-1.21],.085,.062);
cone('tail2','tail',[0,1.78,-1.21],[0,1.98,-1.23],.062,.07);
ell('tail3','pom',[0,2.06,-1.19],[.125,.145,.13]);
const BN=Object.keys(BONES);

function dist(p,x,y,z){
  if(p.t===0){
    const dx=p.b[0]-p.a[0],dy=p.b[1]-p.a[1],dz=p.b[2]-p.a[2];
    const px=x-p.a[0],py=y-p.a[1],pz=z-p.a[2];
    let u=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz);u=u<0?0:u>1?1:u;
    return Math.hypot(px-u*dx,py-u*dy,pz-u*dz)-(p.r1+(p.r2-p.r1)*u);
  }
  const ax=x-p.c[0],ay=y-p.c[1],Z=z-p.c[2],X=ax*p.cz+ay*p.sz,Y=-ax*p.sz+ay*p.cz,r=p.r;
  const k0=Math.hypot(X/r[0],Y/r[1],Z/r[2]),k1=Math.hypot(X/(r[0]*r[0]),Y/(r[1]*r[1]),Z/(r[2]*r[2]));
  return k1<1e-6?-Math.min(r[0],r[1],r[2]):k0*(k0-1)/k1;
}
const K=.055;
const smin=(a,b,k)=>{const h=Math.max(0,Math.min(1,.5+.5*(b-a)/k));return b+(a-b)*h-k*h*(1-h)};
function field(x,y,z){                                    // 모든 덩어리를 매끄럽게 하나로 녹인 거리장
  let s=0,e=9;
  for(const p of PRIM){const d=dist(p,x,y,z);if(p.tag==='ear')e=Math.min(e,d);else if(d<.6)s+=Math.exp(-d/K)}
  return smin(s>0?-K*Math.log(s):1,e,.035);
}
const grad=(x,y,z,h=.012)=>{
  const g=[field(x+h,y,z)-field(x-h,y,z),field(x,y+h,z)-field(x,y-h,z),field(x,y,z+h)-field(x,y,z-h)],l=Math.hypot(...g)||1;
  return[g[0]/l,g[1]/l,g[2]/l];
};
/* 표면망(surface nets): 거리장 -> 이음매 없는 한 덩어리 메시 */
function skinMesh(h){
  const lo=[-.72,-.06,-1.46],hi=[.72,2.72,1.86],N=lo.map((l,i)=>Math.ceil((hi[i]-l)/h)+1);
  const S=N[0]*N[1]*N[2],id=(i,j,k)=>i+N[0]*(j+N[1]*k),A=new Float32Array(S),E=new Float32Array(S).fill(9);
  for(const p of PRIM){
    const c0=p.t?p.c:p.a,c1=p.t?p.c:p.b,m=(p.t?Math.max(...p.r):Math.max(p.r1,p.r2))+.17,r=[0,1,2].map(a=>[
      Math.max(0,Math.floor((Math.min(c0[a],c1[a])-m-lo[a])/h)),Math.min(N[a]-1,Math.ceil((Math.max(c0[a],c1[a])+m-lo[a])/h))]);
    for(let k=r[2][0];k<=r[2][1];k++)for(let j=r[1][0];j<=r[1][1];j++)for(let i=r[0][0];i<=r[0][1];i++){
      const d=dist(p,lo[0]+i*h,lo[1]+j*h,lo[2]+k*h),q=id(i,j,k);
      if(p.tag==='ear')E[q]=Math.min(E[q],d);else A[q]+=Math.exp(-d/K);
    }
  }
  const F=A.map((a,q)=>smin(a>0?Math.min(1,-K*Math.log(a)):1,E[q],.035));
  const cell=new Int32Array(S).fill(-1),P=[],T=[];
  const C=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],ED=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(let k=0;k<N[2]-1;k++)for(let j=0;j<N[1]-1;j++)for(let i=0;i<N[0]-1;i++){
    const f=C.map(c=>F[id(i+c[0],j+c[1],k+c[2])]);let n=0,x=0,y=0,z=0;
    for(const[a,b]of ED)if((f[a]<0)!==(f[b]<0)){const t=f[a]/(f[a]-f[b]),p=C[a],q=C[b];x+=p[0]+(q[0]-p[0])*t;y+=p[1]+(q[1]-p[1])*t;z+=p[2]+(q[2]-p[2])*t;n++}
    if(!n)continue;
    cell[id(i,j,k)]=P.length;P.push([lo[0]+(i+x/n)*h,lo[1]+(j+y/n)*h,lo[2]+(k+z/n)*h]);
  }
  const st=[1,N[0],N[0]*N[1]];
  for(let k=1;k<N[2]-1;k++)for(let j=1;j<N[1]-1;j++)for(let i=1;i<N[0]-1;i++){
    const q=id(i,j,k);
    for(let a=0;a<3;a++){
      const s0=F[q]<0,s1=F[q+st[a]]<0;if(s0===s1)continue;
      const u=st[(a+1)%3],v=st[(a+2)%3],w=[cell[q],cell[q-u],cell[q-u-v],cell[q-v]];
      if(w.some(e=>e<0))continue;
      if(s0)w.reverse();T.push(w[0],w[2],w[1],w[0],w[3],w[2]);
    }
  }
  for(const p of P)for(let r=0;r<2;r++){const f=field(...p),g=grad(...p);for(let a=0;a<3;a++)p[a]-=g[a]*f*.8}
  return{P,T};
}

/* ========== 2. 부위별 털 길이·결·색 ========== */
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t)};
const rgb=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const WHITE=rgb('#fffaf2'),ROOT=rgb('#f3e7da'),TAN=rgb('#d29a5e'),TANR=rgb('#b87b42'),BROWN=rgb('#8f623c'),PINK=rgb('#f3d9cd'),DARK=rgb('#2c1e19'),SAND=rgb('#eadcc4');
function onSkin(p,dir){let[x,y,z]=p;for(let i=0;i<60;i++){const f=field(x,y,z);if(f<.001)break;x-=dir[0]*f*.7;y-=dir[1]*f*.7;z-=dir[2]*f*.7}return[x,y,z]}
const ER=.058,EYE={};
for(const s of[1,-1]){const d=[s*.36,.05,.93],p=onSkin(H(s*.186+d[0]*.3,-.045,.27+d[2]*.3),d),g=grad(...p);EYE[s]={p,n:g,c:p.map((v,i)=>v-g[i]*ER*.50)}}
const NOSE=(()=>{const d=[0,.12,.99];return onSkin(H(0,-.18,.8),d)})();
const MY=-.345,lipPt=x=>{const p=onSkin(H(x,MY-3.4*x*x,.8),[0,-.05,1]);return p};
const LIP=[-.064,-.044,-.022,0,.022,.044,.064].map(lipPt);
const dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const PADS=[];
for(const s of[1,-1])for(const[n,z]of[['hand',.53],['foot',-.82]]){const S=s>0?'L':'R';
  PADS.push({b:n+S,c:[s*.255,.036,z-.05],r:[.056,.02,.048]});
  for(const[x,o]of[[-.054,-.004],[-.022,.036],[.022,.036],[.054,-.004]])PADS.push({b:n+S,c:[s*.255+x,.037,z+o],r:[.023,.018,.03]});
}
function furAt(p,g,tag){
  const l=[p[0]-HC[0],p[1]-HC[1],p[2]-HC[2]],de=Math.min(dd(p,EYE[1].p),dd(p,EYE[-1].p)),dn=dd(p,NOSE);
  const hd=tag==='head'||tag==='muzzle';
  let len={body:.145,bust:.185,rump:.17,thigh:.145,leg:.13,paw:.05,neck:.165,head:.12,muzzle:.105,ear:.135,tail:.10,pom:.22}[tag];
  let comb={body:[0,-.45,-.75],bust:[0,-.9,.1],rump:[0,-.5,-.6],thigh:[0,-.7,-.4],leg:[0,-.8,0],paw:[0,-.3,.6],neck:[0,-.8,-.1],head:[0,0,0],muzzle:[Math.sign(l[0])*.55*cl(Math.abs(l[0])/.06),-.75,-.15],ear:[0,-1,0],tail:[0,.6,-.3],pom:[0,.25,0]}[tag];
  let curl={body:.8,bust:1,rump:.9,thigh:1,leg:1,paw:.6,neck:.9,head:.35,muzzle:.45,ear:.75,tail:.5,pom:.7}[tag];
  if(hd){                                                 // 정수리: 가위로 다듬은 둥근 솜 모양
    const c=[0,.02,-.02],R=[.485,.485,.505];let a=0,b=0,q=-1;
    for(let i=0;i<3;i++){const w=1/(R[i]*R[i]);a+=g[i]*g[i]*w;b+=(l[i]-c[i])*g[i]*w;q+=(l[i]-c[i])**2*w}
    const dome=(-b+Math.sqrt(Math.max(0,b*b-a*q)))/a,k=ss(-.22,.16,l[1])*(tag==='muzzle'?.2:1);
    len=len*(1-k)+cl(dome,.06,.20)*k;curl=curl*(1-k)+.15*k;comb=comb.map(v=>v*(1-k));
    const front=ss(.05,.2,l[2]);
    len*=1-front*(1-ss(.07,.25,de))*.80;                  // 눈가는 짧게
    len*=.34+.66*ss(.09,.24,dn)
  }
  if(de<ER*.92)len=0;
  if(dn<.066)len=0;
  let dl=9;for(const q of LIP)dl=Math.min(dl,dd(p,q));
  if(dl<.10)len*=.40+.60*ss(.02,.10,dl);
  if(tag==='paw'){len*=ss(.024,.055,p[1])}
  if(tag==='body')len=len+(.085-len)*ss(-.2,-.8,g[1]);
  // 색
  let tip=WHITE,root=ROOT,a=0;
  if(tag==='ear'){
    const inn=cl((.50-Math.abs(l[0]))/.15),fr=ss(-.14,.10,l[2]);
    a=l[0]<0?cl(.22+.95*inn*(.3+.7*fr)):cl(.10+.55*inn*fr);
    root=mix(root,TANR,a);tip=mix(tip,TAN,a*(l[0]<0?.80:.55));
  }else if(hd){
    const e=EYE[-1].p,d=Math.hypot(l[0]-(e[0]-.105),(p[1]-e[1]-.0)*.95,(p[2]-e[2]+.09)*.8);
    a=l[0]<-.10?1-ss(.07,.22,d):0;
    tip=mix(tip,TAN,a*.72);root=mix(root,TANR,a);
    const br=(1-ss(.055,.125,dd(p,[e[0]-.01,e[1],e[2]])))*(l[0]<0?.75:0);tip=mix(tip,BROWN,br);root=mix(root,BROWN,br);
    const dk=ss(ER*.70,ER*.95,de)*(1-ss(ER+.006,ER+.045,de));tip=mix(tip,DARK,dk*.45);root=mix(root,DARK,dk*.35);
    if(tag==='muzzle'){const y=ss(-.22,-.42,l[1])*.4;tip=mix(tip,SAND,y)}
    if(dn<.10)root=mix(root,SAND,.5);
  }
  if(tag==='paw'){tip=mix(tip,SAND,.5);root=mix(root,SAND,.6);if(p[1]<.05){tip=mix(tip,DARK,.25);root=mix(root,PINK,.5)}}
  if(tag==='body')root=mix(root,PINK,ss(-.3,-.8,g[1]));
  return{len,comb,curl,tip,root};
}

/* ========== 3. 털 무늬 텍스처: R 속털 높이, G 겉털 높이, B/A 가닥 밝기 ========== */
let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
function strandTex(n){
  const D=new Uint8Array(n*n*4);
  const layer=(cells,r0,h0,h1,ch,cb)=>{
    const c=n/cells,R=r0*c;
    for(let i=0;i<cells;i++)for(let j=0;j<cells;j++){
      const x=(i+.5+(rnd()-.5)*.9)*c,y=(j+.5+(rnd()-.5)*.9)*c,h=h0+(h1-h0)*rnd(),br=rnd()*255;
      for(let v=Math.floor(y-R);v<=y+R;v++)for(let u=Math.floor(x-R);u<=x+R;u++){
        const d=Math.hypot(u+.5-x,v+.5-y)/R;if(d>=1)continue;
        const q=4*(((v+n)%n)*n+(u+n)%n),t=255*h*(1-d**1.35);if(t>D[q+ch]){D[q+ch]=t;D[q+cb]=br}
      }
    }
  };
  layer(104,.95,.55,1,0,2);layer(40,.62,.55,1,1,3);
  const t=new THREE.DataTexture(D,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
function clumpTex(n,cells){                                // RG 다발 중심 방향, B 다발 길이, A 다발 회전
  const D=new Uint8Array(n*n*4),c=n/cells,P=[];
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)P.push([(i+.5+(rnd()-.5)*.9)*c,(j+.5+(rnd()-.5)*.9)*c,rnd(),rnd()]);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const ci=Math.floor(x/c),cj=Math.floor(y/c);let b=1e9,bx=0,by=0,bp=P[0];
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const p=P[((cj+j+cells)%cells)*cells+(ci+i+cells)%cells];
      let dx=p[0]-x-.5,dy=p[1]-y-.5;dx-=Math.round(dx/n)*n;dy-=Math.round(dy/n)*n;const d=dx*dx+dy*dy;if(d<b){b=d;bx=dx;by=dy;bp=p}}
    const q=4*(y*n+x);D[q]=127.5+127.5*cl(bx/c,-1,1);D[q+1]=127.5+127.5*cl(by/c,-1,1);D[q+2]=bp[2]*255;D[q+3]=bp[3]*255;
  }
  const t=new THREE.DataTexture(D,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

/* ========== 4. 셸 털 셰이더 ========== */
const MAXL=32;
const furVert=`
#include <common>
#include <skinning_pars_vertex>
attribute float aLayer; attribute vec4 aFur; attribute vec3 aComb,aTip,aRoot;
uniform vec3 uLagP[NB],uLagL[NB],uLagA[NB]; uniform float uN,uBreath,uTime,uLenMul,uJaw,uBig; uniform vec4 uTouch;
varying vec3 vRest,vN,vW,vTip,vRoot,vRN; varying vec4 vF; varying float vT;
void main(){
  float t=aLayer/uN; vT=t; vRest=position; vRN=normal; vTip=aTip; vRoot=aRoot; vF=aFur;
  mat4 bx=getBoneMatrix(skinIndex.x),by=getBoneMatrix(skinIndex.y),bz=getBoneMatrix(skinIndex.z),bw=getBoneMatrix(skinIndex.w);
  mat4 sm=skinWeight.x*bx+skinWeight.y*by+skinWeight.z*bz+skinWeight.w*bw; sm=bindMatrixInverse*sm*bindMatrix;
  mat4 M=modelMatrix*sm; mat3 R=mat3(M)/uBig;
  vec3 n=normalize(R*normal), c=R*aComb;
  vec3 P=(M*vec4(position+normal*max(0.,aFur.w)*uBreath+vec3(0.,-.085,-.03)*uJaw*max(0.,-aFur.w),1.)).xyz;
  int b=int(skinIndex.x+.5); vec3 lag=uLagL[b]+cross(uLagA[b],P-uLagP[b]);
  b=int(skinIndex.y+.5); lag=mix(lag,uLagL[b]+cross(uLagA[b],P-uLagP[b]),skinWeight.y/(skinWeight.x+skinWeight.y+1e-4));
  float L=aFur.x*uLenMul*uBig,t2=t*t;
  vec3 wind=vec3(sin(uTime*1.3+P.y*2.+P.z),0.,cos(uTime*1.1+P.x*3.))*.035;
  vec3 off=n*t*(1.-.16*t*length(aComb))+c*t2*.62+vec3(0.,-.16,0.)*t2+wind*t2;
  vec3 tc=P-uTouch.xyz; float tf=uTouch.w*exp(-dot(tc,tc)*7.); lag+=normalize(tc+1e-3)*tf*.14-n*tf*.10;
  vec3 lg=lag/max(L,.03); float ll=length(lg); lg*=min(1.,1.1/max(ll,1e-4)); lg-=n*min(0.,dot(lg,n))*mix(.8,.25,tf);
  off+=lg*t2;
  P+=off*L; vN=normalize(n+c*t*.35+lg*t*.25); vW=P;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const furFrag=`
precision highp float;
uniform float uCloth; uniform sampler2D tS,tC; uniform vec3 uSun,uSunC,uSky,uGnd; uniform float uN,uDens;
varying vec3 vRest,vN,vW,vTip,vRoot,vRN; varying vec4 vF; varying float vT;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)*37.);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float clothD(vec3 p){                                         // 옷이 덮는 몸통: 0보다 크면 옷 안쪽
  float d=min(p.z+.50-.40*smoothstep(1.34,1.08,p.y),.10-dot(vec2(p.y-1.50,p.z-.52),vec2(.55,.835)));
  vec2 q=vec2(p.y-.98,p.z-.42); d=min(d,length(q*vec2(1.,1.12))-.26+max(0.,.16-abs(p.x))*3.);
  return min(d,p.y-.96);}
void main(){
  float t=vT;
  if(t>0.&&vF.x<.004)discard;
  if(uCloth>.5&&t>.12&&vRN.y>-2.&&clothD(vRest)>.012)discard;
  vec3 w=abs(vRN)+(h3(floor(vRest*46.))-.5)*.16; vec3 dx=dFdx(vRest),dy=dFdy(vRest);
  vec2 uv,gx,gy; float o;
  if(w.x>w.y&&w.x>w.z){uv=vRest.zy;gx=dx.zy;gy=dy.zy;o=.31;}else if(w.y>w.z){uv=vRest.xz;gx=dx.xz;gy=dy.xz;o=.67;}else{uv=vRest.xy;gx=dx.xy;gy=dy.xy;o=0.;}
  uv+=o;
  vec4 C=textureGrad(tC,uv*.50,gx*.50,gy*.50); vec2 cv=(C.rg*2.-1.); float ph=C.a*6.2831;
  float cd=length(cv);
  vec2 q=uv-cv*.075*t*(.25+.75*t)*(.30+.70*vF.z)+vec2(cos(ph+t*4.2),sin(ph+t*4.2))*.030*t*vF.z;
  vec4 S=textureGrad(tS,q*uDens,gx*uDens,gy*uDens);
  float len=.74+.26*C.b; len*=1.-(.12+.30*C.b)*smoothstep(.18,.85,cd)*vF.z;
  float under=S.r*mix(.84,.70,vF.z), guard=S.g*mix(.86,1.04,vF.z);
  float T=max(under,guard)*len;
  float soft=.22+.20*t;
  float jn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; float a=t<=0.?1.:smoothstep(0.,soft,T-t+jn*.9/uN);
  a*=.92-.40*t*t; if(t>0.)a*=mix(.62,1.,smoothstep(.02,.40,abs(dot(normalize(vN),normalize(cameraPosition-vW)))));
  if(a<.04)discard;
  vec3 tw=w.x>w.y&&w.x>w.z?vec3(0.,cv.y,cv.x):w.y>w.z?vec3(cv.x,0.,cv.y):vec3(cv.x,cv.y,0.); vec3 N=normalize(vN-tw*(.10+.50*vF.z)*(.4+.6*t)),Ey=normalize(cameraPosition-vW); float nl=dot(N,uSun),nv=max(0.,dot(N,Ey));
  float strand=mix(S.b,S.a,step(under,guard));
  vec3 alb=mix(vRoot,vTip,smoothstep(0.,.62,t))*(.96+.07*strand);
  float dep=mix(.60,1.,smoothstep(0.,.8,t+.10))*mix(1.,.76,smoothstep(.20,.85,cd)*(1.-.5*t)*vF.z);
  float ao=vF.y, wrap=clamp((nl+.55)/1.55,0.,1.); wrap*=wrap*.4+.6;
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5)*ao;
  float back=smoothstep(.12,.72,dot(-Ey,uSun)), fre=pow(1.-nv,2.2);
  vec3 col=alb*(uSunC*wrap*mix(.62,1.,ao)+amb)*dep;
  col+=uSunC*vTip*fre*t*(.14+5.2*back+.22*max(0.,nl+.4))*ao;                       // 역광 테두리
  col+=alb*uSunC*back*t*.42;                                                        // 털 속 투과광
  vec3 Hh=normalize(Ey+uSun); col+=vec3(1.,.97,.9)*pow(max(0.,1.-abs(dot(N,Hh)-.86)*3.2),4.)*.045*t*strand;
  col=col/(1.+max(vec3(0.),col-.72)*.62);
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;


/* ---------- 옷: 몸에 딱 맞게 감싸는 천 한 겹 ---------- */
const CLOTHD=`float clothD(vec3 p){                                         // 옷이 덮는 몸통: 0보다 크면 옷 안쪽
  float d=min(p.z+.50-.40*smoothstep(1.34,1.08,p.y),.10-dot(vec2(p.y-1.50,p.z-.52),vec2(.55,.835)));
  vec2 q=vec2(p.y-.98,p.z-.42); d=min(d,length(q*vec2(1.,1.12))-.26+max(0.,.16-abs(p.x))*3.);
  return min(d,p.y-.96);}
`;
const clothVert=furVert.replace('attribute float aLayer; ','').replace('float t=aLayer/uN; vT=t;','float t=.0; vT=t;').replace('P+=off*L;','P+=off*L+n*uOut*uBig;').replace('uniform float uN,','uniform float uOut,uN,');
const clothFrag=`
precision highp float;
uniform vec3 uSun,uSunC,uSky,uGnd,uC1,uC2,uC3; uniform float uPat,uMetal; varying vec3 vRest,vN,vW,vTip,vRoot,vRN; varying vec4 vF; varying float vT;
${CLOTHD}
float bx(vec2 p,vec2 c,float r){return smoothstep(r+.012,r-.012,length(p-c));}
void main(){
  float d=clothD(vRest); if(d<0.)discard;
  vec3 p=vRest; float a=atan(p.x,p.y-1.36); vec3 c=uC1; float bump=0.,shine=0.;
  float rib=sin(p.z*150.)*.5+.5, ribA=sin(a*52.)*.5+.5;
  if(uPat<.5){bump=ribA;c*=.86+.14*ribA;}                                                    // 골지 니트
  else if(uPat<1.5){float k=step(.5,fract(p.z*4.2));c=mix(uC1,uC2,k);bump=ribA;c*=.88+.12*ribA;}  // 줄무늬
  else if(uPat<2.5){float b=smoothstep(.055,.045,abs(p.z+.12));c=mix(c,vec3(.02),b);float bk=smoothstep(.075,.065,max(abs(p.z+.12),abs(a)*.36));c=mix(c,vec3(.95,.72,.15),bk);} // 산타
  else if(uPat<3.5){float q=fract(p.z*5.2);bump=smoothstep(0.,.18,q)*smoothstep(1.,.80,q);c*=.55+.45*bump;shine=1.;float r=bx(vec2(fract(a*2.6)-.5,(q-.5)*.6),vec2(0.),.10);c=mix(c,uC2,r);}       // 갑옷
  else if(uPat<4.5){vec2 g=vec2(a*2.6,p.z*5.),i=floor(g),f=fract(g)-.5;float h=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5);f+=vec2(h-.5,fract(h*7.)-.5)*.35;float an=atan(f.y,f.x),r=length(f);float fl=smoothstep(.02,-.02,r-.20-.07*cos(an*5.));c=mix(c,h<.5?uC2:uC3,fl);c=mix(c,vec3(1.,.85,.3),smoothstep(.07,.05,r));} // 꽃무늬
  else{float s=smoothstep(.02,-.02,abs(fract(a*1.6+p.z*1.2)-.5)-.06);c=mix(c,uC2,s);shine=.5;}      // 왕실
  if(uPat<.5||(uPat>3.5&&uPat<4.5)){vec2 q=vec2(a*.36,p.z-.02);float s=step(0.,1.);if(uPat<.5){float f=max(bx(q,vec2(0.),.105),max(bx(q,vec2(-.085,.075),.045),bx(q,vec2(.085,.075),.045)));vec3 b=vec3(.62,.40,.20);b=mix(b,vec3(.86,.70,.50),bx(q,vec2(0.,-.035),.055));float e=max(bx(q,vec2(-.042,.028),.014),bx(q,vec2(.042,.028),.014));b=mix(b,vec3(.05),max(e,bx(q,vec2(0.,-.018),.017)));c=mix(c,b,f);}} // 곰돌이 자수
  float hem=smoothstep(.055,.045,d); c=mix(c,uC3,hem); if(uPat>1.5&&uPat<2.5)c=mix(c,vec3(.95),smoothstep(.085,.075,d));
  vec3 N=normalize(vN),E=normalize(cameraPosition-vW); N=normalize(N+vec3(0.,0.,(bump-.5)*.25));
  float nl=dot(N,uSun),w=clamp((nl+.35)/1.35,0.,1.); vec3 am=mix(uGnd,uSky,N.y*.5+.5)*vF.y;
  vec3 col=c*(uSunC*w*1.05+am*.95); vec3 H=normalize(E+uSun); float sp=pow(max(0.,dot(N,H)),mix(18.,60.,uMetal));
  col+=uSunC*sp*mix(.05,.95,uMetal)*mix(vec3(1.),c+.3,uMetal)+c*pow(1.-max(0.,dot(N,E)),3.)*uSky*mix(.4,1.2,uMetal);
  col*=.72+.28*smoothstep(0.,.09,d);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`.replace('${CLOTHD}',()=>CLOTHD);
/* ========== 장면: 햇살 좋은 잔디 공원 ========== */
// 공기: 멀수록 먼저 푸르스름해지고, 더 멀면 뿌옇게 녹아듦(대기 산란 흉내). 색 보정: 밝은 곳은 따뜻하게, 어두운 곳은 서늘하게, 대비 살짝. 바오 털은 빼고(NOGRADE)
Object.assign(THREE.ShaderChunk,{fog_fragment:`#ifdef USE_FOG
{float fd=clamp((vFogDepth-fogNear)/(fogFar-fogNear),0.,1.),ff=fd*fd*(3.-2.*fd);ff=1.-(1.-ff)*exp(-max(0.,vFogDepth-fogNear*.8)*.006);
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor*vec3(.80,.94,1.08),fogColor,smoothstep(.10,.75,fd)),ff);}
#endif`,colorspace_fragment:`gl_FragColor=linearToOutputTexel(gl_FragColor);
#ifndef NOGRADE
{vec3 c=gl_FragColor.rgb,q=min(c,vec3(1.));c=mix(c,q*q*(3.-2.*q)+c-q,.15);float l=dot(c,vec3(.30,.59,.11));c=max(vec3(0.),mix(vec3(l),c,1.05));gl_FragColor.rgb=c*mix(vec3(.955,1.,1.06),vec3(1.012,1.002,.988),smoothstep(.08,.80,l));}
#endif`});
const $=i=>document.getElementById(i),cv=$('c');
let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch(e){$('load').textContent='이 브라우저에서는 3D 화면을 열 수 없어요. 크롬으로 열어 주세요.';throw e}
let DPR=Math.min(devicePixelRatio||1,2);R.setPixelRatio(DPR);
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const HAZE='#d5ebdc',SC=new THREE.Scene();SC.fog=new THREE.Fog(HAZE,24,92);
const CAM=new THREE.PerspectiveCamera(38,1,.1,360);
const SUN=V(.52,.74,.42).normalize(),FIELD=30;              // FIELD: 울타리 반지름
const lin=(h,t='srgb')=>new THREE.Color(h);
// 폰이 그래픽 메모리를 비우면(앱을 내려 뒀을 때 등) 캔버스 그림도 같이 지워져 하늘이 검게 됨 → 원본을 일반 메모리(ImageData)에 보관하고, 복구되면 다시 만듦
const REVIVE=[],keepPx=c=>c.getContext('2d').getImageData(0,0,c.width,c.height);cv.addEventListener('webglcontextrestored',()=>{for(const f of REVIVE)try{f()}catch(e){console.error(e)}});
const canvasTex=(w,h,draw,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d',{willReadFrequently:true}),w,h);const t=new THREE.CanvasTexture(keepPx(c));t.colorSpace=THREE.SRGBColorSpace;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8}return t};
SC.add(new THREE.HemisphereLight('#e3f2ff','#a3bd78',1.75));
const DL=new THREE.DirectionalLight('#fff0d6',3);DL.castShadow=true;DL.shadow.mapSize.set(1024,1024);DL.shadow.radius=5;DL.shadow.bias=-.002;
Object.assign(DL.shadow.camera,{left:-3.4,right:3.4,top:3.8,bottom:-3.4,near:1,far:22});SC.add(DL,DL.target);

// 하늘 + 뭉게구름
for(let i=0;i<765;i++)rnd();                                                            // (나무와 꽃 자리가 예전과 같도록 난수 순서를 맞춤)
// 구름: 진짜 부피 구름은 폰에 무거워서, 두께와 햇빛 그늘을 시작할 때 한 번만 계산해 하늘에 구워 둠
const SKY=new THREE.Mesh(new THREE.SphereGeometry(330,40,18,0,6.2832,0,1.7279),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,depthWrite:false,map:canvasTex(2048,512,(x,w,h)=>{
  const W=1024,H=232,Y0=212,H0=512*90/99,N=(u,v,P,sd)=>{const i=Math.floor(u),j=Math.floor(v);let a=u-i,b=v-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const q=(x,y)=>{x=((x%P)+P)%P;let n=Math.imul(x*374761+y*668265+sd*1274,1103515245);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};const A=q(i,j),B=q(i,j+1);return(A+(q(i+1,j)-A)*a)*(1-b)+(B+(q(i+1,j+1)-B)*a)*b};
  const l=x.createLinearGradient(0,0,0,H0);l.addColorStop(0,'#3f9bdb');l.addColorStop(.55,'#82c8ed');l.addColorStop(.86,'#c4e6ef');l.addColorStop(1,HAZE);x.fillStyle=l;x.fillRect(0,0,w,h);x.fillStyle=HAZE;x.fillRect(0,H0,w,h);
  // 뭉게구름 덩이: 바닥은 납작하고 위는 몽글몽글. 낮을수록(멀수록) 작고 납작함
  const Q=[];for(let i=0;i<17;i++){const r=k=>N(i*3+.5+k*41,k+.5,997,5),b=.42+.44*Math.pow((i+.5)/17,.8),s=(1.25-b)*(.45+1.1*r(1));const cx=((i*.381966+r(2)*.05)%1)*W,w_=s*66,h_=s*92;for(let j=0;j<9;j++){const q=(j+.5)/9*2-1+(r(3+j)-.5)*.3;Q.push([cx+q*w_,b*H-h_*(1-q*q)*(.15+.75*r(12+j)),w_*(.20+.20*r(21+j))*(1-.35*q*q),b*H+3])}}
  const puff=(X,y,f)=>{let m=0;for(const q of Q){let dx=Math.abs(X-q[0]);if(dx>W/2)dx=W-dx;if(dx>q[2]*1.5)continue;const dy=y-q[1];if(dy>q[2]*3||dy<-q[2]*3)continue;const r=1-Math.hypot(dx,dy*.52)/q[2]+(f-.42)*.95;m=Math.max(m,Math.min(r,(q[3]-y)/9+.1+(f-.4)*.5))}return ss(.0,.42,m)};
  const d=new Float32Array(W*H);for(let y=0;y<H;y++){const v=y/H,en=ss(0,.30,v)*(1-ss(.84,1,v));if(en<=0)continue;for(let X=0;X<W;X++){const u=X/W,yy=v*(3.0+2.2*v);
    let f=0,a=.5,F=56;for(let o=0;o<4;o++){f+=a*Math.abs(2*N(u*F,v*F*.125+o*7,F,11+o)-1);a*=.52;F*=2}
    d[y*W+X]=puff(X,y,f)*en}}
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),im=g.createImageData(W,H),I=im.data;
  for(let y=0;y<H;y++)for(let X=0;X<W;X++){const k=y*W+X,a=d[k];if(a<=0)continue;let sh=0;for(let t=1;t<7;t++){const yy=y-t*4;if(yy>=0)sh+=d[yy*W+((X-t*2+W)%W)]}   // 해 쪽으로 여섯 걸음, 막힌 만큼 그늘
    const s=Math.exp(-sh*.34),e=(1-a)*.12;I[4*k]=188+67*Math.min(1,s+e);I[4*k+1]=209+45*Math.min(1,s+e);I[4*k+2]=226+22*Math.min(1,s+e);I[4*k+3]=255*ss(0,.55,a)*.96}
  g.putImageData(im,0,0);x.imageSmoothingQuality='high';x.drawImage(c,0,Y0,w,H);
})}));SC.add(SKY);
const TH={uStone:{value:0},uTint:{value:new THREE.Color(1,1,1)},uLava:{value:0},uTT:{value:0}};

// 땅: 잔디 무늬 + 흙길
const POND=[4,82,14],ROADS=[[31,8,64,16],[-30,11,-60,24],[1,32,3,66],[-12,-30,-33,-97],[21,-24,47,-56]],HURDLE=[];   // 연못 자리, 들판 길
const PATH=`float sg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);vec2 n=vec2(-d.y,d.x)/length(d);return length(p-a-d*t-n*sin(t*6.283)*1.6);}
float pw(vec2 p){float r=length(p),a=atan(p.y,p.x);float w=1.-smoothstep(1.25,1.95,abs(r-18.5-1.6*sin(a*3.)-.8*sin(a*7.+1.)));if(r>29.){float d=${ROADS.map(q=>`sg(p,vec2(${q[0]}.,${q[1]}.),vec2(${q[2]}.,${q[3]}.))`).reduce((a,b)=>`min(${a},${b})`)};w=1.-smoothstep(1.3,2.,d);}return w;}
float pond(vec2 p){return length(p-vec2(${POND[0]}.,${POND[1]}.))-${POND[2]}.;}`;
// 잔디색: 넓은 얼룩(싱그러운 곳, 살짝 마른 곳, 클로버) - 바닥과 풀잎이 같은 식을 써서 이어져 보임. treeSh는 나무 그늘
const GCOL=`uniform vec4 uTr[12];
vec3 gcol(vec2 p){float a=ns(p*.055+11.),b=ns(p*.21+3.),c=ns(p*.9);vec3 k=mix(vec3(.125,.235,.040),vec3(.185,.315,.055),b);k=mix(k,vec3(.285,.330,.085),smoothstep(.56,.86,a)*.55);k=mix(k,vec3(.085,.220,.060),smoothstep(.62,.80,ns(p*.33+40.))*.55);return k*(.88+.26*c);}
float treeSh(vec2 p){float s=1.;for(int i=0;i<12;i++){if(uTr[i].z<=0.)continue;vec2 d=p-uTr[i].xy;float r=length(d)/uTr[i].z;if(r<1.15){float n=ns(p*.85+uTr[i].xy)*.55+ns(p*2.3)*.45;s=min(s,1.-uTr[i].w*smoothstep(1.12,.50,r+(n-.5)*.75));}}return s;}`;
const onPath=(x,z,m=2.2)=>ROADS.some(([a,b,c,d])=>{const u=c-a,v=d-b,l=u*u+v*v,t=cl(((x-a)*u+(z-b)*v)/l),n=Math.sqrt(l),w=Math.sin(t*6.283)*1.6;return Math.hypot(x-a-u*t+v/n*w,z-b-v*t-u/n*w)<m});
const pathAt=(x,z)=>{const r=Math.hypot(x,z),a=Math.atan2(z,x);return Math.abs(r-18.5-1.6*Math.sin(a*3)-.8*Math.sin(a*7+1))<2.1};
{
  // 위에서 본 풀결(흑백): 어두운 밑풀부터 밝은 끝까지 겹겹이. 색은 셰이더가 넓은 얼룩으로 입힘
  const t=canvasTex(1024,1024,(y)=>{y.fillStyle='#5c5c5c';y.fillRect(0,0,1024,1024);y.lineCap='round';const N=46000;
    for(let i=0;i<N;i++){const u=i/N,a=rnd()*1024,b=rnd()*1024,an=rnd()*6.283,l=5+rnd()*11,l2=an+(rnd()-.5)*1.1,g=Math.round(58+u*118+rnd()*46);y.strokeStyle=`rgba(${g},${g},${g},.62)`;y.lineWidth=.9+rnd()*1.3;const x1=Math.cos(an)*l*.5,y1=Math.sin(an)*l*.5,x2=x1+Math.cos(l2)*l*.5,y2=y1+Math.sin(l2)*l*.5;
      for(const ox of a<32?[0,1024]:a>992?[0,-1024]:[0])for(const oy of b<32?[0,1024]:b>992?[0,-1024]:[0]){y.beginPath();y.moveTo(a+ox,b+oy);y.quadraticCurveTo(a+ox+x1,b+oy+y1,a+ox+x2,b+oy+y2);y.stroke()}}},1);
  t.colorSpace=THREE.NoColorSpace;t.anisotropy=16;
  const m=new THREE.MeshLambertMaterial({map:t});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,TH);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=vec2(position.x,-position.y);');
    s.uniforms.uTr=GR.uTr;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vG;uniform float uStone,uLava,uTT;uniform vec3 uTint;\n'+PATH+'float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}float gH=0.,gS=0.;\n'+GCOL)
     .replace('#include <map_fragment>','if(uStone<.5){float k=smoothstep(.35,.65,ns(vG*.45+3.));vec2 r=mat2(.80,-.60,.60,.80)*vG;float d1=texture2D(map,vG*.155).r,d2=texture2D(map,r*.112+.37).r,d3=texture2D(map,r.yx*.031).r;float far=smoothstep(12.,48.,length(cameraPosition.xz-vec2(vG.x,vG.y)));float d=mix(mix(d1,d2,k),d3,far*.65);d=(d-.45)*mix(1.35,.8,far)+.82;diffuseColor.rgb=gcol(vG)*max(.30,d)*treeSh(vG);}\n if(uStone<.5){float pz=clamp(pw(vG)+(ns(vG*3.)-.5)*.35*step(.02,pw(vG)),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.41,.25)*(.80+.30*ns(vG*5.)+.16*hs(floor(vG*22.))),smoothstep(.25,.8,pz));}\n if(uStone>.5){vec2 q=vG*.42;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));float h=hs(i),n1=ns(vG*3.),n2=ns(vG*9.+h*40.),n3=ns(vG*26.);e-=.035*ns(vG*4.+i*3.)+.10*smoothstep(.62,.9,ns(vG*1.7+i*5.))*step(.45,hs(i+9.));float ed=smoothstep(.005,.075,e),ck=1.-smoothstep(.0,.030,abs(ns(vG*1.15+i*7.3+.35*n1)-.5)+.06*step(hs(i+4.),.55));vec3 st=mix(vec3(.30,.31,.36),vec3(.36,.33,.31),hs(i+2.)*.7)*(.74+.40*h)*(.72+.26*n1+.20*n2+.14*n3);st*=(.28+.72*ed)*(1.-.45*ck*ed);st*=1.+.35*smoothstep(.10,.02,e)*ed;gH=ed*(.055+.03*h)+.020*n2+.008*n3+.016*n1-.030*ck*ed;gS=ed*(.35+.5*n2);float mo=smoothstep(.55,.8,ns(vG*.45+7.));st=mix(st,st*vec3(.65,.95,.60),mo*.6*(1.-uLava));float cr=1.-smoothstep(.0,.07,abs(ns(vG*.55)-.5));st=mix(st,vec3(1.6,.42,.06)*(.8+.3*sin(uTT*2.+vG.x)),cr*uLava);diffuseColor.rgb=st;} if(uStone<.5){float po=pond(vG);if(po<4.){vec3 sa=vec3(.80,.70,.48)*(.88+.18*ns(vG*2.)+.12*hs(floor(vG*26.)));diffuseColor.rgb=mix(sa,diffuseColor.rgb,smoothstep(1.2,3.4,po+ns(vG*1.3)*1.2));}} diffuseColor.rgb*=uTint;').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(uStone>.5){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1),fa=1.-smoothstep(9.,24.,length(vViewPosition));vec3 gr=sign(dt)*(dFdx(gH)*r1+dFdy(gH)*r2)*fa*1.25;normal=normalize(abs(dt)*normal-gr);}')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n#if NUM_DIR_LIGHTS>0\nif(uStone>.5){vec3 hv=normalize(directionalLights[0].direction+normalize(vViewPosition));totalEmissiveRadiance+=directionalLights[0].color*pow(max(0.,dot(normal,hv)),34.)*.055*gS*(1.-uLava*.4);}\n#endif');
  };
  const f=new THREE.Mesh(new THREE.CircleGeometry(300,64),m);f.rotation.x=-Math.PI/2;f.receiveShadow=true;SC.add(f);
}
// 잔디 잎: 바오 주변만 따라다니며 그리는 진짜 풀
const GR={uC:{value:new THREE.Vector2()},uT:{value:0},uDog:{value:V(0,0,0)},uFogC:{value:new THREE.Color(HAZE)},uSplash:{value:0},uTint:TH.uTint,uSun:{value:SUN},uTr:{value:Array.from({length:12},()=>new THREE.Vector4(0,0,0,0))}},GSIZE=28,GTUFT=8000;
let grass;{
  // 한 포기 = 휘어진 풀잎 5장
  const g=new THREE.InstancedBufferGeometry(),o=new Float32Array(GTUFT*4),P=[],A=[],I=[];
  for(let b=0;b<5;b++){const an=b*1.2566+.4*rnd(),r=.035+.075*rnd(),h=.62+.5*rnd(),ln=.22+.45*rnd(),s=P.length/3;for(const[x,t]of[[-1,0],[1,0],[-.86,.34],[.86,.34],[-.55,.70],[.55,.70],[0,1]]){P.push(x,t,0);A.push(an,r,h,ln)}I.push(s,s+1,s+2,s+2,s+1,s+3,s+2,s+3,s+4,s+4,s+3,s+5,s+4,s+5,s+6)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aB',new THREE.Float32BufferAttribute(A,4));g.setIndex(I);
  for(let i=0;i<GTUFT;i++){o[4*i]=rnd()*GSIZE;o[4*i+1]=rnd()*GSIZE;o[4*i+2]=rnd();o[4*i+3]=rnd()}
  g.setAttribute('aO',new THREE.InstancedBufferAttribute(o,4));
  grass=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:GR,vertexShader:`attribute vec4 aO,aB;uniform vec2 uC;uniform float uT;uniform vec3 uDog;varying float vH,vF,vS,vL;varying vec3 vK,vN;${PATH}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}${GCOL}
void main(){float S=${GSIZE}.;vec2 w=mod(aO.xy-uC+S*.5,S)-S*.5+uC;float dc=length(w-uC),e=1.-smoothstep(S*.30,S*.49,dc);
 float ta=ns(w*.27+7.),h=(.10+.15*ta*ta+.09*aO.z)*aB.z*e*(1.-smoothstep(.02,.30,pw(w)))*smoothstep(1.6,3.6,pond(w));h*=step(.03,h);
 float an=aB.x+aO.w*6.283;vec2 o=vec2(cos(an),sin(an)),sd=vec2(-o.y,o.x);vec2 b=w+o*aB.y*(1.+aO.z);float t=position.y;
 vec2 q=b-uDog.xz;float k=exp(-dot(q,q)*.62)*(1.-smoothstep(.0,.9,uDog.y));h*=1.-.60*k;
 float gu=ns(b*.16-vec2(uT*.55,uT*.22)),wi=(gu-.35)*.30+.035*sin(uT*3.4+b.x*2.1+b.y*1.7);
 vec2 bn=o*aB.w*.55+vec2(.86,.42)*wi+normalize(q+1e-3)*k*.55;float wd=(.0085+.0060*aO.z)*(1.+dc*.07);
 vec3 p=vec3(b.x,0.,b.y)+vec3(sd.x*position.x*wd,h*(t-.12*t*t*length(bn)),sd.y*position.x*wd)+vec3(bn.x,0.,bn.y)*h*t*t*1.15;
 vN=normalize(vec3(o.x*.75+sd.x*position.x*.55,.75,o.y*.75+sd.y*position.x*.55));vH=t;vL=fract(aO.z*7.13+aB.x);vS=treeSh(b);vK=gcol(b);vec4 m=viewMatrix*vec4(p,1.);vF=-m.z;gl_Position=projectionMatrix*m;}`,
   fragmentShader:`varying float vH,vF,vS,vL;varying vec3 vK,vN;uniform vec3 uFogC,uTint,uSun;void main(){vec3 n=normalize(vN);float nl=max(0.,dot(n,uSun));
 vec3 tip=mix(vK*vec3(2.15,1.90,1.55),vK*vec3(2.75,2.05,1.75),vL)+vec3(.02,.03,.0),c=mix(vK*.72,tip,vH*vH*.35+vH*.65);
 c*=(.62+.50*nl);c+=vK*vec3(1.1,1.,.3)*pow(vH,2.)*.35*vS;c*=mix(.62,1.,vS);c*=mix(vec3(1.),vec3(.80,.95,1.06),(1.-vS)*.8);
 c=mix(c*uTint,uFogC,smoothstep(24.,92.,vF));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));
  grass.frustumCulled=false;SC.add(grass);
}
const inst=(g,m,n,fn,shadow)=>{const I=new THREE.InstancedMesh(g,m,n),o=new THREE.Object3D(),c=new THREE.Color();for(let i=0;i<n;i++){o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);const k=fn(o,i,c);o.updateMatrix();I.setMatrixAt(i,o.matrix);if(k)I.setColorAt(i,c)}I.frustumCulled=false;SC.add(I);return I};
const merge=L=>{                                            // 작은 도형 여러 개를 하나로
  const p=[],n=[],u=[],c=[];for(const[g0,col]of L){const g=g0.index?g0.toNonIndexed():g0,k=new THREE.Color(col||'#fff');p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);u.push(...g.attributes.uv.array);for(let i=0;i<g.attributes.position.count;i++)c.push(k.r,k.g,k.b)}
  const g=new THREE.BufferGeometry();[['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]].forEach(([a,b,s])=>g.setAttribute(a,new THREE.Float32BufferAttribute(b,s)));return g};
const SEE={value:new THREE.Vector4(0,1,0,2.6)},SEET={value:new THREE.Vector4(0,1,0,0)};
const seeThru=(m,u)=>{m.onBeforeCompile=s=>{s.uniforms.uSee=u;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>','#include <project_vertex>\n#ifdef USE_INSTANCING\nvWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;uniform vec4 uSee;').replace('#include <map_fragment>','if(uSee.w>.1){vec3 a=uSee.xyz-cameraPosition;float l=length(a);a/=l;vec3 q=vWp-cameraPosition;float t=dot(q,a),r=length(q-a*t),k=smoothstep(uSee.w*(.45+.55*t/l),uSee.w*(.75+.95*t/l),r);if(t<l-.6&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>k)discard;}\n#include <map_fragment>')};};
// 나무 줄기 모양(위 도형과 같은 식): 높이 y에서 굵기, 중심에서 각도 a 쪽 껍질 위치
const trunkR=(T,y)=>{y/=T.s;return T.s*(1.05-.43*cl(y/11))*(1+.55*Math.exp(-y/11*14))};
const trunkAt=(T,y,a,out,v)=>{const l=y/T.s,k=Math.floor(l/1.375),f=l/1.375-k,w=i=>.35*Math.sin(3*i/8),c=T.s*(w(k)*(1-f)+w(k+1)*f),r=trunkR(T,y)+out;return v.set(T.x+c*Math.cos(T.rot)+Math.sin(a)*r,y,T.z-c*Math.sin(T.rot)+Math.cos(a)*r)};
const FAR=[],farStep=()=>{for(const[m,k]of FAR)m.position.set(CAM.position.x*k,0,CAM.position.z*k)};
const HILLM=[],HIT=[],TREE=[],TGEO={};                                               // 부딪히는 것들 {x,z,r}
// 나무
{
  const spots=[];
  for(const[x,z]of[[-9,-9],[11,7],[-12,9],[7,-24],[-24,-2],[24,-8]]){spots.push([x,z,.85+rnd()*.25]);HIT.push({x,z,r:1.35})}const inner=spots.length;
  for(let i=0;i<26;i++){const a=i/26*6.283+rnd()*.15,r=37+rnd()*20;const s=.95+rnd()*.5;let b=a;while(onPath(Math.cos(b)*r,Math.sin(b)*r,3.6))b+=.05;spots.push([Math.cos(b)*r,Math.sin(b)*r,s])}
  const bark=canvasTex(128,256,(x,w,h)=>{x.fillStyle='#7b5a3e';x.fillRect(0,0,w,h);for(let i=0;i<520;i++){x.strokeStyle=`hsl(${22+rnd()*10} ${22+rnd()*14}% ${18+rnd()*30}% / .6)`;x.lineWidth=1+rnd()*3;const a=rnd()*w,b=rnd()*h;x.beginPath();x.moveTo(a,b);x.lineTo(a+(rnd()-.5)*8,b+10+rnd()*30);x.stroke()}});
  const T=new THREE.CylinderGeometry(.62,1.05,11,14,8),P=T.attributes.position;for(let i=0;i<P.count;i++){const y=(P.getY(i)+5.5)/11,a=Math.atan2(P.getZ(i),P.getX(i)),k=1+.55*Math.exp(-y*14)*(1+.4*Math.sin(a*5))+.05*Math.sin(a*3+y*9);P.setXYZ(i,P.getX(i)*k+.35*Math.sin(y*3),P.getY(i)+5.5,P.getZ(i)*k)}T.computeVertexNormals();
  const br=[[T]];for(const[a,l,y]of[[.6,4.6,8.6],[2.7,4.2,9.3],[4.6,4.8,8]]){const b=new THREE.CylinderGeometry(.14,.34,l,8);b.translate(0,l/2,0);b.rotateZ(-.85);b.rotateY(a);b.translate(.3,y,0);br.push([b])}
  {const b=new THREE.CylinderGeometry(.20,.32,3.9,10,3);b.rotateZ(-1.5708);b.translate(1.95-.1,5.6,0);br.push([b]);const t=new THREE.CylinderGeometry(.03,.07,1.0,6);t.translate(0,.5,0);t.rotateZ(-.9);t.translate(3.4,5.7,0);br.push([t])}   // 바오가 올라앉는 굵은 가지
  const tm=merge(br);const barkM=new THREE.MeshLambertMaterial({map:bark,vertexColors:true});seeThru(barkM,SEET);inst(tm,barkM,spots.length,(o,i)=>{const[x,z,s]=spots[i];o.position.set(x,0,z);o.rotation.y=i*2.1;o.scale.setScalar(s)});
  const leaf=canvasTex(256,256,(x,w)=>{for(let i=0;i<46;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*92;x.save();x.translate(w/2+Math.cos(a)*r,w/2+Math.sin(a)*r);x.rotate(rnd()*6.283);x.fillStyle=`hsl(${82+rnd()*24} ${40+rnd()*18}% ${30+rnd()*27}%)`;x.beginPath();x.moveTo(-17,0);x.quadraticCurveTo(0,-14,18,0);x.quadraticCurveTo(0,14,-17,0);x.fill();x.strokeStyle='rgba(30,60,10,.35)';x.beginPath();x.moveTo(-15,0);x.lineTo(15,0);x.stroke();x.restore()}});
  const L=[],C=[[0,13.4,0,4.3],[3.4,11.8,1,3.2],[-3.1,12.2,-1.6,3.3],[.8,11.6,-3.4,3],[-1.2,11.7,3.3,3.1],[.6,15.6,.4,3.1],[4.2,6.1,0,.75]];
  const p=[],n=[],u=[],c=[];for(const[cx,cy,cz,r]of C)for(let i=0;i<(r<1?9:46);i++){
    const d=V(rnd()-.5,rnd()-.42,rnd()-.5).normalize(),q=V(cx,cy,cz).addScaledVector(d,r*(.72+rnd()*.32)),s=(1.25+rnd()*.7)*(r<1?.5:1),a=V(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),b=V(0,0,0).crossVectors(a,d).normalize();a.crossVectors(b,d);a.lerp(d,.35).normalize();
    const N=q.clone().sub(V(0,11.5,0)).normalize().lerp(d,.5).normalize(),sh=.62+.45*cl((q.y-9)/8);
    for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){p.push(q.x+(a.x*x+b.x*y)*s,q.y+(a.y*x+b.y*y)*s,q.z+(a.z*x+b.z*y)*s);n.push(N.x,N.y,N.z);u.push(x*.5+.5,y*.5+.5);c.push(sh,sh,sh)}}
  const G=new THREE.BufferGeometry();[['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]].forEach(([a,b,s])=>G.setAttribute(a,new THREE.Float32BufferAttribute(b,s)));
  const leafM=new THREE.MeshLambertMaterial({map:leaf,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true});    // 카메라와 바오 사이에 낀 잎은 성기게 지움
  seeThru(leafM,SEE);
  spots.forEach(([x,z,s],i)=>{TREE.push({i,x,z,s,rot:i*2.1,branch:i*2.1+1.5708});if(i>=inner)HIT.push({x,z,r:1.35*s})});
  inst(G,leafM,spots.length,(o,i,c)=>{const[x,z,s]=spots[i];o.position.set(x,0,z);o.rotation.y=i*2.1;o.scale.setScalar(s);c.setHSL(.24+rnd()*.05,.25,.80+rnd()*.12);return 1});
  Object.assign(TGEO,{trunk:tm,barkM,leaf:G,leafM});
}
// 낮은 울타리
{
  const N=112,w=6.283*(FIELD+.6)/N,bx=(x,y,z,a,b,c,col)=>{const g=new THREE.BoxGeometry(a,b,c);g.translate(x,y,z);return[g,col]};
  const tip=x=>{const g=new THREE.ConeGeometry(.30,.36,4);g.rotateY(Math.PI/4);g.scale(1,1,.32);g.translate(x,3.18,0);return[g,'#fff8ea']};
  const L=[bx(0,1.05,-.1,w*1.03,.26,.10,'#e9ddc8'),bx(0,2.3,-.1,w*1.03,.26,.10,'#e9ddc8')];for(const x of[-w/4,w/4])L.push(bx(x,1.5,0,.42,3,.12,'#fff8ea'),tip(x));
  Object.assign(TGEO,{fence:merge(L),fenceM:new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#6b655a'}),fw:w});inst(TGEO.fence,TGEO.fenceM,N,(o,i)=>{const a=i/N*6.283;o.scale.y=.74;o.position.set(Math.sin(a)*(FIELD+.6),0,Math.cos(a)*(FIELD+.6));o.rotation.y=a+Math.PI});
}
// 꽃, 언덕, 벤치
{
  const p=canvasTex(64,64,(x)=>{x.translate(32,32);for(let i=0;i<9;i++){x.rotate(6.283/9);x.fillStyle='#fff';x.beginPath();x.ellipse(0,-18,6.5,12,0,0,7);x.fill()}x.fillStyle='#f4b62c';x.beginPath();x.arc(0,0,9,0,7);x.fill()});
  const g=new THREE.PlaneGeometry(.30,.30);g.rotateX(-1.35);const cols=['#ffffff','#ffe07a','#ffb9c9','#fff3d0'];
  inst(g,new THREE.MeshBasicMaterial({map:p,alphaTest:.4,side:THREE.DoubleSide}),400,(o,i,c)=>{let x,z;do{const cx=Math.floor(i/16),a=cx*2.4,r=6+(cx*7.7)%22;x=Math.cos(a)*r+(rnd()-.5)*4.4;z=Math.sin(a)*r+(rnd()-.5)*4.4}while(pathAt(x,z)||Math.hypot(x,z)>FIELD-1);o.position.set(x,.28+rnd()*.16,z);o.rotation.y=rnd()*6.28;o.scale.setScalar(.6+rnd()*.6);c.set(cols[Math.floor(i/16)%4]);return 1});
  HILLM.push(new THREE.MeshBasicMaterial({color:'#bfdcc0',fog:false,vertexColors:true,side:THREE.DoubleSide}));
  {const q=(x,y)=>{let n=Math.imul(x*374761+y*668265+77,1103515245);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296},
    nd=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,U=u*u*(3-2*u),W=v*v*(3-2*v),A=q(i,j),B=q(i+1,j),C=q(i,j+1),E=q(i+1,j+1),k=A-B-C+E;return[A+(B-A)*U+(C-A)*W+k*U*W,6*u*(1-u)*(B-A+k*W),6*v*(1-v)*(C-A+k*U)]},
    ero=(x,y,o)=>{let h=0,a=1,t=0,dx=0,dy=0;for(let i=0;i<o;i++){const n=nd(x,y);dx+=n[1];dy+=n[2];h+=a*n[0]/(1+.9*(dx*dx+dy*dy));t+=a;a*=.5;[x,y]=[x*1.6-y*1.2+5,x*1.2+y*1.6]}return h/t},   // 가파른 곳은 잔굴곡을 줄여 능선은 날카롭고 골은 매끈하게(침식)
    base=new THREE.Color('#bfdcc0'),haze=new THREE.Color(HAZE);
  const ring=(r0,r1,nr,na,H,fr,oc,lo,hi,hz,fol)=>{const P=[],C=[],I=[],ht=(x,z,v)=>-5+H*Math.pow(Math.sin(Math.min(1,v*1.25)*1.5708),1.4)*(.10+1.55*ero(x*fr+31,z*fr+9,oc)),c=new THREE.Color(),L=new THREE.Color(lo),T=new THREE.Color(hi);
    for(let i=0;i<=nr;i++)for(let j=0;j<=na;j++){const v=i/nr,r=r0+(r1-r0)*v,a=j/na*6.28319,x=Math.cos(a)*r,z=Math.sin(a)*r,y=ht(x,z,v),e=3,hx=(ht(x+e,z,v)-ht(x-e,z,v))/(2*e),hz_=(ht(x,z+e,v)-ht(x,z-e,v))/(2*e),tx=-Math.sin(a),tz=Math.cos(a),sl=(hx*tx+hz_*tz);
      P.push(x,y,z);const lit=cl(.52-sl*1.9),top=ss(H*.25,H*.95,y);c.copy(L).lerp(T,lit*.8+top*.2).lerp(haze,1-(1-hz)*ss(-3,H*.42,y));C.push(c.r/base.r,c.g/base.g,c.b/base.b)}
    for(let i=0;i<nr;i++)for(let j=0;j<na;j++){const k=i*(na+1)+j;I.push(k,k+1,k+na+1,k+1,k+na+2,k+na+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);const m=new THREE.Mesh(g,HILLM[0]);m.frustumCulled=false;m.onBeforeRender=()=>{};SC.add(m);FAR.push([m,fol])};
  ring(250,292,12,320,44,.026,5,'#78a6bb','#d3e6de',.44,.8);                          // 먼 산
  ring(178,214,8,220,15,.034,4,'#74ae7d','#b6d996',.34,.3)}                            // 가까운 언덕
  const B_=(x,y,z,a,b,c,col,rx=0)=>{const g=new THREE.BoxGeometry(a,b,c);g.rotateX(rx);g.translate(x,y,z);return[g,col]},L=[];
  for(let i=0;i<4;i++)L.push(B_(0,3.6,-1.1+i*.72,11,.24,.58,i%2?'#b5793f':'#c08649'));for(let i=0;i<3;i++)L.push(B_(0,4.8+i*.95,-1.75-i*.16,11,.72,.22,i%2?'#b5793f':'#c08649',-.16));
  for(const x of[-4.4,4.4])L.push(B_(x,1.75,-1,.34,3.5,.34,'#4a4f4a'),B_(x,1.75,1,.34,3.5,.34,'#4a4f4a'),B_(x,5,-1.6,.34,3.6,.24,'#4a4f4a',-.16));
  const bm=new THREE.MeshLambertMaterial({vertexColors:true});seeThru(bm,SEET);const b=new THREE.Mesh(merge(L),bm);b.position.set(-3,0,-25);SC.add(b);for(const x of[-7,-4.5,-1.5,1])HIT.push({x,z:-25,r:1.7,b:1});
}
{ // 울타리 밖 들꽃
  const p=canvasTex(64,64,(x)=>{x.translate(32,32);for(let i=0;i<7;i++){x.rotate(6.283/7);x.fillStyle='#fff';x.beginPath();x.ellipse(0,-17,8,13,0,0,7);x.fill()}x.fillStyle='#f4b62c';x.beginPath();x.arc(0,0,9,0,7);x.fill()}),g=new THREE.PlaneGeometry(.34,.34);g.rotateX(-1.35);const cols=['#c9a6ff','#ffffff','#ffd0dc'];
  inst(g,new THREE.MeshBasicMaterial({map:p,alphaTest:.4,side:THREE.DoubleSide}),420,(o,i,c)=>{const q=Math.floor(i/14),a=q*2.39+(rnd()-.5)*.14,r=34+(q*5.3)%12+(rnd()-.5)*3.6;o.position.set(Math.cos(a)*r,.30+rnd()*.2,Math.sin(a)*r);o.rotation.y=rnd()*6.28;o.scale.setScalar(.7+rnd()*.7);c.set(cols[q%3]);return 1});
}
/* ========== 넓은 들판: 연못, 벚꽃길, 강아지 마을, 놀이터, 할아버지 나무 ========== */
const FENCES=[{x:0,z:0,R:FIELD+.6,n:'공원'},{x:84,z:20,R:20,n:'강아지 마을'},{x:-80,z:30,R:20,n:'놀이터'}],OUTR=112;
const ZONE=[{n:'연못',x:POND[0],z:POND[1],r:19},{n:'벚꽃길',x:-28,z:-78,r:20},{n:'할아버지 나무',x:54,z:-64,r:13}];
const waterDep=(x,z)=>{const d=Math.hypot(x-POND[0],z-POND[1]);return d<POND[2]?.60*ss(0,4.5,POND[2]-d):0};
const HILL=[],DUCK=[],LEAFY=[];let BIGB=null;
{
  const far=(x,z,m)=>FENCES.every(f=>Math.hypot(x-f.x,z-f.z)>f.R+m)&&Math.hypot(x-POND[0],z-POND[1])>POND[2]+m+2&&!onPath(x,z,2.6+m*.2)&&Math.hypot(x-ZONE[2].x,z-ZONE[2].z)>9+m;
  const free=(x,z,m)=>far(x,z,m)&&!TREE.some(t=>Math.hypot(x-t.x,z-t.z)<6.5+m);
  // 나무 더 심기: 숲, 벚나무, 할아버지 나무
  const green=[],pink=[];let k=0;while(green.length<44&&k++<4000){const a=rnd()*6.283,r=60+rnd()*48,x=Math.cos(a)*r,z=Math.sin(a)*r,s=.9+rnd()*.6;if(Math.hypot(x+28,z+78)<21||!free(x,z,1)||green.some(g=>Math.hypot(x-g[0],z-g[1])<8.5))continue;green.push([x,z,s])}
  for(const[t,o]of[[0,-6],[0,6],[1,-6.5],[1,6.5],[2,-6],[2,6],[3,-6.5],[3,6.5]]){const u=t*7.2;pink.push([-20.5-u*.38+o*.93,-58.5-u*.93-o*.38,.72+rnd()*.16])}pink.push([-42,-72,.85],[-14,-84,.8],[-45,-88,.9]);
  const add=(L,leafG,leafMat,col)=>{const at=TREE.length;for(const q of L)for(const f of FENCES){const x=q[0]-f.x,z=q[1]-f.z,d=Math.hypot(x,z),k=f.R+5.2;if(d>f.R&&d<k){q[0]=f.x+x/d*k;q[1]=f.z+z/d*k}}L.forEach(([x,z,s],i)=>{const rot=(at+i)*2.1;TREE.push({i:at+i,x,z,s,rot,branch:rot+1.5708});HIT.push({x,z,r:1.35*s})});const T=TREE.slice(at),set=(o,i)=>{const t=T[i];o.position.set(t.x,0,t.z);o.rotation.y=t.rot;o.scale.setScalar(t.s)};
    LEAFY.push({I:inst(TGEO.trunk,TGEO.barkM,L.length,set),T},{I:inst(leafG,leafMat,L.length,(o,i,c)=>{set(o,i);col(c);return 1}),T})};
  add([...green,[ZONE[2].x,ZONE[2].z,2.1]],TGEO.leaf,TGEO.leafM,c=>c.setHSL(.22+rnd()*.07,.28,.76+rnd()*.14));
  const pt=canvasTex(256,256,(x,w)=>{for(let i=0;i<70;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*98;x.save();x.translate(w/2+Math.cos(a)*r,w/2+Math.sin(a)*r);x.rotate(rnd()*6.283);x.fillStyle=`hsl(${340+rnd()*14} ${70+rnd()*20}% ${80+rnd()*14}%)`;for(let p=0;p<5;p++){x.rotate(1.2566);x.beginPath();x.ellipse(0,-8,5.5,8,0,0,7);x.fill()}x.fillStyle='#e8799a';x.beginPath();x.arc(0,0,2.6,0,7);x.fill();x.restore()}}),pm=new THREE.MeshLambertMaterial({map:pt,alphaTest:.45,side:THREE.DoubleSide,emissive:'#5a3a44'});seeThru(pm,SEE);
  add(pink,TGEO.leaf,pm,c=>c.setHSL(.95,.5,.90+rnd()*.08));
  // 낮은 울타리 두 곳 더
  for(const f of FENCES.slice(1)){const N=Math.round(112*f.R/(FIELD+.6)),w=6.283*f.R/N/TGEO.fw;inst(TGEO.fence,TGEO.fenceM,N,(o,i)=>{const a=i/N*6.283;o.scale.set(w,.74,1);o.position.set(f.x+Math.sin(a)*f.R,0,f.z+Math.cos(a)*f.R);o.rotation.y=a+Math.PI})}
  // 연못: 물결, 바오가 지나간 자리의 동그란 물살
  // 물결: 물 표면이 정말로 오르내리고(네 방향 파도), 기울기로 하늘 비침과 햇빛 반짝임을 계산
  const WAVE=`vec3 wv(vec2 p,float t){vec3 o=vec3(0.);vec4 a=vec4(.030,.022,.014,.010),k=vec4(1.1,1.7,2.9,4.3),s=vec4(1.5,1.9,2.6,3.2);vec2 d[4];d[0]=vec2(.86,.51);d[1]=vec2(-.45,.89);d[2]=vec2(.25,-.97);d[3]=vec2(-.93,-.37);
 for(int i=0;i<4;i++){float ph=dot(d[i],p)*k[i]+t*s[i];o.x+=a[i]*sin(ph);o.yz+=a[i]*k[i]*cos(ph)*d[i];}return o;}`;
  const wm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:GR,vertexShader:`uniform float uT;varying vec2 vP;varying vec3 vW;varying float vF;${WAVE}
void main(){vP=position.xz;float e=smoothstep(.0,2.5,${POND[2].toFixed(1)}-length(vP));vec4 w=modelMatrix*vec4(position.x,position.y+(wv(vP,uT).x+.05)*e,position.z,1.);vW=w.xyz;vec4 m=viewMatrix*w;vF=-m.z;gl_Position=projectionMatrix*m;}`,
    fragmentShader:`varying vec2 vP;varying vec3 vW;varying float vF;uniform float uT;uniform vec3 uDog,uFogC,uSun;uniform float uSplash;
float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
${WAVE}
void main(){float r=length(vP),e=${POND[2].toFixed(1)}-r+.7*sin(atan(vP.y,vP.x)*5.)*.6;if(e<0.)discard;
 vec3 w=wv(vP,uT);vec2 q=vP*2.3;float a=ns(q+uT*.5),b=ns(q*1.7-uT*.6+4.);vec2 g=w.yz*1.25+vec2(a-.5,b-.5)*.26*smoothstep(60.,8.,vF);
 vec2 d=vW.xz-uDog.xz;float l=length(d)+1e-3,rk=exp(-l*.55)*uSplash;g+=d/l*cos(l*7.-uT*9.)*rk*.55;
 vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(cameraPosition-vW),rf=reflect(-v,n);
 vec3 col=mix(vec3(.30,.62,.56),vec3(.045,.27,.40),smoothstep(0.,6.,e));float c=abs(ns(vP*.6+uT*.22)-ns(vP*1.1-uT*.30+4.));col+=pow(1.-smoothstep(0.,.16,c),2.)*.13*(1.-smoothstep(1.,7.,e));
 col+=vec3(.05,.16,.13)*smoothstep(-.02,.07,w.x);                                   // 솟은 물결은 속이 비쳐 밝게
 float fr=.04+.96*pow(1.-max(0.,dot(n,v)),4.);col=mix(col,mix(vec3(.74,.89,.93),vec3(.30,.62,.86),clamp(rf.y*1.3,0.,1.)),clamp(fr*1.15+.10,0.,.9));
 col+=vec3(1.,.95,.80)*(pow(max(0.,dot(rf,uSun)),90.)*1.4+pow(max(0.,dot(rf,uSun)),9.)*.10);
 float fo=1.-smoothstep(.0,.45+.25*sin(uT*1.3+vP.x*1.6+vP.y),e);col=mix(col,vec3(.94,.98,.96),fo*.7);
 gl_FragColor=vec4(mix(col,uFogC,smoothstep(24.,92.,vF)),.94);
#include <colorspace_fragment>
}`});
  const wg=new THREE.RingGeometry(.01,POND[2]+.6,72,20);wg.rotateX(-Math.PI/2);const wa=new THREE.Mesh(wg,wm);wa.position.set(POND[0],.04,POND[1]);wa.renderOrder=-1;SC.add(wa);
  // 연잎과 갈대, 오리
  {const g=new THREE.CircleGeometry(.62,20,.25,5.8);g.rotateX(-Math.PI/2);inst(g,new THREE.MeshLambertMaterial({color:'#5d9a4a',side:THREE.DoubleSide}),16,(o,i)=>{const a=1.9+i*.21+rnd()*.2,r=9.5+rnd()*3;o.position.set(POND[0]+Math.cos(a)*r,.075+i*.001,POND[1]+Math.sin(a)*r);o.rotation.y=rnd()*6;o.scale.setScalar(.7+rnd()*.7)});
   const L=[];for(let i=0;i<7;i++){const h=1.5+rnd()*1.2,s=new THREE.CylinderGeometry(.018,.03,h,5);s.translate(0,h/2,0);s.rotateZ((rnd()-.5)*.25);s.translate((rnd()-.5)*.8,0,(rnd()-.5)*.8);L.push([s,'#6f9a45']);if(i%2){const c=new THREE.CapsuleGeometry(.065,.28,4,8),p=s.attributes.position;c.translate(p.getX(0),h-.1,p.getZ(0));L.push([c,'#7a4f2c'])}}
   inst(merge(L),new THREE.MeshLambertMaterial({vertexColors:true}),22,(o,i)=>{const a=1.7+i*.17+rnd()*.12,r=POND[2]-.4+rnd()*1.2;o.position.set(POND[0]+Math.cos(a)*r,0,POND[1]+Math.sin(a)*r);o.rotation.y=rnd()*6;o.scale.setScalar(.8+rnd()*.5)});
   const s=(r,x,y,z,c,a=1,b=1,d=1)=>{const g=new THREE.SphereGeometry(r,14,10);g.scale(a,b,d);g.translate(x,y,z);return[g,c]},dg=c=>merge([s(.36,0,.22,0,c,.85,.75,1.25),s(.21,0,.68,.34,c),s(.14,0,.45,.27,c,.9,1.6,.9),s(.12,0,.38,-.46,c,.7,.8,1.2),s(.09,0,.64,.55,'#f39a2c',1.2,.45,1.2),s(.032,.13,.74,.45,'#15100c'),s(.032,-.13,.74,.45,'#15100c'),s(.24,.19,.28,-.05,'#f2ead6',.35,.7,1.2),s(.24,-.19,.28,-.05,'#f2ead6',.35,.7,1.2)]);
   for(let i=0;i<4;i++){const m=new THREE.Mesh(dg(i?'#ffdf6b':'#fdfaf2'),new THREE.MeshLambertMaterial({vertexColors:true}));m.scale.setScalar(i?.62:1);SC.add(m);DUCK.push({m,a:i*.35,x:POND[0]+4-i,z:POND[1]+3,y:0,v:.7})}}
  // 강아지 마을: 알록달록 개집
  {const H=(wall,roof)=>{const L=[],b=(a,h,c,x,y,z,col)=>{const g=new THREE.BoxGeometry(a,h,c);g.translate(x,y,z);L.push([g,col])};b(3.4,2.4,3.2,0,1.2,0,wall);const s=new THREE.Shape();s.moveTo(-1.7,2.4);s.lineTo(1.7,2.4);s.lineTo(0,4.0);const g=new THREE.ExtrudeGeometry(s,{depth:3.2,bevelEnabled:false});g.translate(0,0,-1.6);L.push([g,wall]);
     for(const q of[1,-1]){const r=new THREE.BoxGeometry(2.75,.2,3.9);r.rotateZ(-q*.755);r.translate(q*.96,3.27,.05);L.push([r,roof])}const d=new THREE.CircleGeometry(.80,24);d.translate(0,1.35,1.615);L.push([d,'#3a2a20']);b(1.6,1.35,.02,0,.68,1.612,'#3a2a20');const bn=new THREE.CapsuleGeometry(.09,.5,4,8);bn.rotateZ(1.5708);bn.translate(0,2.78,1.66);L.push([bn,'#fff6e2']);for(const x of[-.3,.3])for(const y of[-.08,.08]){const k=new THREE.SphereGeometry(.115,10,8);k.translate(x,2.78+y,1.66);L.push([k,'#fff6e2'])}return merge(L)};
   const m=new THREE.MeshLambertMaterial({vertexColors:true}),f=FENCES[1];seeThru(m,SEET);[['#f6e2bd','#d8574a'],['#dceaf4','#4a86c8'],['#fbe7ec','#e08aa4'],['#e6f1d6','#6a9d4c'],['#fff3cf','#e6a23c']].forEach(([w,r],i)=>{const a=.35+i*1.02,x=f.x+Math.sin(a)*15.6,z=f.z+Math.cos(a)*15.6,h=new THREE.Mesh(H(w,r),m);h.position.set(x,0,z);h.rotation.y=a+Math.PI;SC.add(h);HIT.push({x,z,r:2.35})})}
  // 놀이터: 허들과 큰 공
  {const f=FENCES[2],b=(a,h,c,x,y,z,col,rz=0)=>{const g=new THREE.BoxGeometry(a,h,c);g.rotateZ(rz);g.translate(x,y,z);return[g,col]},L=[b(.22,1.9,.22,-1.9,.95,0,'#fff8ea'),b(.22,1.9,.22,1.9,.95,0,'#fff8ea'),b(.9,.14,.5,-1.9,.07,0,'#e9ddc8'),b(.9,.14,.5,1.9,.07,0,'#e9ddc8')];
   const G=merge(L),bar=(()=>{const q=[];for(let i=0;i<7;i++){const c=new THREE.CylinderGeometry(.075,.075,3.7/7,8);c.rotateZ(1.5708);c.translate((i-3)*3.7/7,0,0);q.push([c,i%2?'#fff8ea':'#e24b5a'])}return merge(q)})(),m=new THREE.MeshLambertMaterial({vertexColors:true});
   for(let i=0;i<5;i++){const a=i*1.2566+.4,g=new THREE.Group(),B_=new THREE.Mesh(bar,m);B_.position.y=.82;g.add(new THREE.Mesh(G,m),B_);g.position.set(f.x+Math.sin(a)*11,0,f.z+Math.cos(a)*11);g.rotation.y=a+1.5708;SC.add(g);HURDLE.push({g,bar:B_,x:g.position.x,z:g.position.z,a:a+1.5708,s:0,t:9,cd:0})}
   const t=canvasTex(256,128,(x,w,h)=>{['#ff6b6b','#fff8ea','#4d96ff','#fff8ea','#ffd93d','#fff8ea'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*w/6,0,w/6+1,h)});x.fillStyle='#fff8ea';x.fillRect(0,0,w,10);x.fillRect(0,h-10,w,10)}),o=new THREE.Mesh(new THREE.SphereGeometry(1.15,28,18),new THREE.MeshStandardMaterial({map:t,roughness:.45}));o.castShadow=true;o.position.set(f.x,1.15,f.z);SC.add(o);BIGB={m:o,vx:0,vz:0,vy:0,ax:V(1,0,0),q:new THREE.Quaternion()}}
  // 들판 끝 덤불, 꽃밭
  {const g=new THREE.SphereGeometry(1,16,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+.10*Math.sin(p.getX(i)*9+p.getY(i)*7)*Math.sin(p.getZ(i)*8);p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k)}g.computeVertexNormals();const bu=new THREE.MeshLambertMaterial({});seeThru(bu,SEET);LEAFY.push({I:inst(g,bu,170,(o,i,c)=>{const a=i/170*6.283,r=OUTR+4+rnd()*3;o.position.set(Math.cos(a)*r,.6,Math.sin(a)*r);o.rotation.y=rnd()*6;o.scale.set(2.6+rnd()*1.2,1.9+rnd()*1.5,2.4+rnd());c.setHSL(.27+rnd()*.05,.34,.30+rnd()*.10);return 1}),T:null})
   const p2=canvasTex(64,64,x=>{x.translate(32,32);for(let i=0;i<6;i++){x.rotate(6.283/6);x.fillStyle='#fff';x.beginPath();x.ellipse(0,-17,9,13,0,0,7);x.fill()}x.fillStyle='#f4b62c';x.beginPath();x.arc(0,0,9,0,7);x.fill()}),fg=new THREE.PlaneGeometry(.36,.36);fg.rotateX(-1.35);const cols=['#ffd24a','#ff8fa8','#ffffff','#b99cff','#ff9d5c'];
   const F=[];let n=0;while(F.length<900&&n++<9000){const q=Math.floor(F.length/22),a=q*2.399,r=54+(q*9.7)%52,x=Math.cos(a)*r+(rnd()-.5)*7,z=Math.sin(a)*r+(rnd()-.5)*7;if(far(x,z,-1.5))F.push([x,z,q]);else if(n%7===0)F.push([Math.cos(a)*r*.98,300,q])}
   inst(fg,new THREE.MeshBasicMaterial({map:p2,alphaTest:.4,side:THREE.DoubleSide}),F.length,(o,i,c)=>{o.position.set(F[i][0],.30+rnd()*.2,F[i][1]);o.rotation.y=rnd()*6.28;o.scale.setScalar(.8+rnd()*.8);c.set(cols[F[i][2]%5]);return 1})}
}
// 멀리 있는 나무는 그리지 않기(원래 자리를 기억해 두고 가까운 것만 앞에 채움)
for(const q of LEAFY){q.M=q.I.instanceMatrix.array.slice();q.C=q.I.instanceColor&&q.I.instanceColor.array.slice();q.n=q.I.count;q.P=Array.from({length:q.n},(_,i)=>[q.M[16*i+12],q.M[16*i+14]])}
let cullT=0;function treeCull(dt){cullT-=dt;if(cullT>0)return;cullT=.3;{const L=PARK.visible?TREE.map(t=>[t,Math.hypot(t.x-D.x,t.z-D.z)]).filter(q=>q[1]<44).sort((a,b)=>a[1]-b[1]):[];for(let i=0;i<12;i++){const u=GR.uTr.value[i];if(L[i]){const t=L[i][0];u.set(t.x-6.2*t.s*.9,t.z-5*t.s*.9,6.6*t.s,.52)}else u.set(0,0,0,0)}}CAM.getWorldDirection(va);const cx=CAM.position.x,cz=CAM.position.z;for(const q of LEAFY){const a=q.I.instanceMatrix.array,c=q.C&&q.I.instanceColor.array;let n=0;for(let i=0;i<q.n;i++){const x=q.P[i][0]-cx,z=q.P[i][1]-cz;if(x*x+z*z>8100||x*va.x+z*va.z<-16)continue;for(let k=0;k<16;k++)a[16*n+k]=q.M[16*i+k];if(c)for(let k=0;k<3;k++)c[3*n+k]=q.C[3*i+k];n++}q.I.count=n;q.I.instanceMatrix.needsUpdate=true;if(c)q.I.instanceColor.needsUpdate=true}}

const PARK=new THREE.Group();for(const c of SC.children.slice())if(!c.isLight&&c!==DL.target&&c!==SKY&&!(c.geometry&&c.geometry.type==='CircleGeometry'))PARK.add(c);SC.add(PARK);
// 던전: 벽돌 벽, 기둥, 횃불
const DUN=new THREE.Group();DUN.visible=false;SC.add(DUN);const FLAME=[];
{
  // 벽돌: 색 그림과 높낮이 그림을 같은 자리에 함께 그림
  const N=1024,hc=document.createElement('canvas');hc.width=hc.height=N;const hx=hc.getContext('2d');hx.fillStyle='#101010';hx.fillRect(0,0,N,N);
  const bt=canvasTex(N,N,x=>{x.fillStyle='#1a1b22';x.fillRect(0,0,N,N);const rc=(c,a,b,w,h,r)=>{c.beginPath();c.moveTo(a+r,b);c.arcTo(a+w,b,a+w,b+h,r);c.arcTo(a+w,b+h,a,b+h,r);c.arcTo(a,b+h,a,b,r);c.arcTo(a,b,a+w,b,r);c.closePath()};
    for(let r=0;r<8;r++)for(let c=0;c<4;c++){const sh=(r%2)*128,w=246-rnd()*10,h=118-rnd()*6,h0=rnd(),l=27+h0*13,hu=222+h0*26;for(const ox of[0,-N]){const a=c*256+sh+5+ox,b=r*128+5;if(a+w<0||a>N)continue;const g=x.createLinearGradient(0,b,0,b+h);g.addColorStop(0,`hsl(${hu} ${8+h0*7}% ${l+5}%)`);g.addColorStop(1,`hsl(${hu} ${8+h0*7}% ${l-6}%)`);x.fillStyle=g;rc(x,a,b,w,h,14);x.fill();const q=Math.round(120+h0*60);hx.fillStyle=`rgb(${q},${q},${q})`;hx.strokeStyle=`rgb(${q*.62|0},${q*.62|0},${q*.62|0})`;hx.lineWidth=9;rc(hx,a,b,w,h,14);hx.fill();hx.stroke()}}
    for(let i=0;i<5200;i++){const a=rnd()*N,b=rnd()*N,r=1+rnd()*rnd()*9,d=rnd()<.5;x.fillStyle=d?`rgba(0,0,0,${.05+rnd()*.12})`:`rgba(255,255,255,${.02+rnd()*.06})`;x.beginPath();x.ellipse(a,b,r,r*(.5+rnd()*.5),rnd()*3,0,7);x.fill();hx.fillStyle=d?'rgba(0,0,0,.14)':'rgba(255,255,255,.10)';hx.beginPath();hx.ellipse(a,b,r,r*.7,0,0,7);hx.fill()}
    for(let i=0;i<15;i++){let a=rnd()*N,b=rnd()*N,an=rnd()*6.28;for(const c of[x,hx]){c.strokeStyle=c===x?'rgba(8,8,12,.75)':'rgba(0,0,0,.8)';c.lineWidth=2.4;c.beginPath();c.moveTo(a,b)}for(let k=0;k<9;k++){an+=(rnd()-.5)*1.3;a+=Math.cos(an)*17;b+=Math.sin(an)*17;x.lineTo(a,b);hx.lineTo(a,b)}x.stroke();hx.stroke()}
    for(let i=0;i<70;i++){const a=rnd()*N,b=rnd()<.6?N-rnd()*260:rnd()*N;for(let k=0;k<26;k++){x.fillStyle=`hsla(${95+rnd()*40} 32% ${20+rnd()*16}% / .34)`;x.beginPath();x.arc(a+(rnd()-.5)*90,b+(rnd()-.5)*50,3+rnd()*11,0,7);x.fill()}}},1);bt.repeat.set(10,1);
  const ht=new THREE.CanvasTexture(keepPx(hc));ht.wrapS=ht.wrapT=THREE.RepeatWrapping;ht.repeat.set(10,1);ht.anisotropy=8;
  const w=new THREE.Mesh(new THREE.CylinderGeometry(24,24,11,96,1,true),new THREE.MeshStandardMaterial({map:bt,bumpMap:ht,bumpScale:9,roughness:.80,color:'#ffffff',emissive:'#ffffff',emissiveMap:bt,emissiveIntensity:.30,side:THREE.BackSide}));w.position.y=5.5;DUN.add(w);
  const ft=canvasTex(64,64,x=>{const g=x.createRadialGradient(32,36,2,32,32,31);g.addColorStop(0,'rgba(255,240,180,1)');g.addColorStop(.35,'rgba(255,160,50,.85)');g.addColorStop(1,'rgba(255,80,10,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});for(let i=0;i<12;i++){const a=i/12*6.283;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:ft,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));s.position.set(Math.sin(a)*20.38,4.5,Math.cos(a)*20.38);DUN.add(s);FLAME.push(s);}
  DUN.late=()=>{         // 기둥·횃불·깃발·돌무더기는 장비 도구로 깎음
    const fl=[];for(let i=0;i<24;i++){const a=i/24*6.2832;fl.push(a)}
    const sh=new THREE.CylinderGeometry(.80,.90,6.3,54,14);{const p=sh.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=p.getY(i),r=Math.hypot(x,z);if(r<.5)continue;const a=Math.atan2(z,x),k=1-.060*Math.pow(Math.abs(Math.cos(a*9)),.7)-.05*Math.max(0,vn(Math.cos(a)*2+5,y*1.1+9,Math.sin(a)*2+5)-.60)*4;p.setXYZ(i,x*k,y,z*k)}sh.computeVertexNormals()}
    const ST1='#767a8c',ST2='#626678',L=[pt(tf(sh,0,4.0,0),ST1,'stone'),lat([[1.02,.72],[1.10,.80],[1.10,.92],[.98,1.0],[1.02,1.08],[.90,1.16],[.80,1.20]],ST2,'stone',1,26,2),lat([[.76,6.95],[.92,7.02],[.90,7.12],[1.06,7.22],[1.18,7.42],[1.20,7.62]],ST2,'stone',1,26,2)];
    const blk=(W,H,D_,y,c)=>{const g=ext(shp(s=>{const a=W/2,b=D_/2,r=.12;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)}),H-.12,.06,c,'stone',1,5);return mv(g,0,y,0,1.5708)};L.push(blk(2.5,.42,2.5,.21,ST2),blk(2.2,.34,2.2,.56,ST1),blk(2.5,.36,2.5,7.80,ST2),blk(2.75,.30,2.75,8.12,ST1));
    L.push(mv(tubeV([[0,3.1,.70],[0,3.0,1.0],[0,3.25,1.22],[0,3.55,1.22]],.045,'#3a3d48','steel',1,{seg:20,rad:8}),0,0,0),lat([[.06,3.5],[.12,3.62],[.20,3.78],[.23,3.95],[.20,3.96],[.10,3.84]],'#3a3d48','steel',1,20),lat([[.04,3.1],[.05,3.5],[.07,3.95],[.08,4.15],[.001,4.18]],'#6b4427','wood',1,14),mv(ring_(.215,.022,'#b98a3a','gold',1,{a:8,b:30}),0,3.92,0,1.5708));for(let k=L.length-3;k<L.length;k++)mv(L[k],0,0,1.22);for(const y of[2.7,5.4])L.push(mv(ring_(.84,.05,'#4a4d5a','steel',1,{a:8,b:48}),0,y,0,1.5708));
    const I=new THREE.InstancedMesh(mergeG(L),gMat({}),12),o=new THREE.Object3D();
    // 발바닥 무늬 깃발
    const fg=new THREE.PlaneGeometry(2.6,4.6,14,22);{const p=fg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,.16*Math.sin(x*3.1+y*.5)*(.35+.65*(2.3-y)/4.6)+.05*Math.sin(y*2.6+x));if(y<-2.2)p.setY(i,y-.55*(1-Math.abs(x)/1.3))}fg.computeVertexNormals()}
    const fm=new THREE.MeshStandardMaterial({roughness:.92,side:THREE.DoubleSide,map:canvasTex(256,460,x=>{const g=x.createLinearGradient(0,0,0,460);g.addColorStop(0,'#8c2438');g.addColorStop(1,'#56142a');x.fillStyle=g;x.fillRect(0,0,256,460);x.strokeStyle='#d9a848';x.lineWidth=13;x.strokeRect(17,14,222,432);x.lineWidth=3;x.strokeRect(34,31,188,398);x.fillStyle='#e9c068';for(const[a,b,c,d,r]of[[128,262,50,40,0],[66,196,18,27,-.4],[106,164,19,29,-.1],[150,164,19,29,.1],[190,196,18,27,.4]]){x.beginPath();x.ellipse(a,b,c,d,r,0,7);x.fill()}for(let i=0;i<460;i+=2){x.fillStyle=`rgba(0,0,0,${.05+.05*(i%4)})`;x.fillRect(0,i,256,1)}for(let i=0;i<256;i+=3){x.fillStyle='rgba(255,255,255,.035)';x.fillRect(i,0,1,460)}})}),F=new THREE.InstancedMesh(fg,fm,6);
    const rg=mergeG([0,1,2,3,4,5].map(i=>{const g=new THREE.IcosahedronGeometry(.34+.16*(i%3),2),p=g.attributes.position;for(let k=0;k<p.count;k++){const n=.72+.56*vn(p.getX(k)*3+i*4,p.getY(k)*3+5,p.getZ(k)*3+2);p.setXYZ(k,p.getX(k)*n,p.getY(k)*n*.78,p.getZ(k)*n)}g.computeVertexNormals();return pt(tf(g,Math.cos(i*1.3)*(.35+.25*(i%3)),.14+.22*(i===5),Math.sin(i*1.3)*.5),['#6b6f80','#585c6c','#7a7e90'][i%3],'stone')})),Q=new THREE.InstancedMesh(rg,gMat({}),14);
    for(let i=0;i<12;i++){const a=i/12*6.283;o.scale.setScalar(1);o.position.set(Math.sin(a)*21.6,0,Math.cos(a)*21.6);o.rotation.set(0,a+Math.PI,0);o.updateMatrix();I.setMatrixAt(i,o.matrix);
      if(i%2===0){const b=a+.2618;o.position.set(Math.sin(b)*23.6,5.3,Math.cos(b)*23.6);o.rotation.set(0,b+Math.PI,0);o.updateMatrix();F.setMatrixAt(i/2,o.matrix)}}
    for(let i=0;i<14;i++){const a=i*.449+.22*Math.sin(i*5),r=22.3-.5*Math.abs(Math.sin(i*3));o.position.set(Math.sin(a)*r,0,Math.cos(a)*r);o.rotation.set(0,i*2.1,0);o.scale.setScalar(.8+.5*Math.abs(Math.sin(i*2.3)));o.updateMatrix();Q.setMatrixAt(i,o.matrix)}
    const G=new THREE.Group();G.add(I,F,Q);for(let i=0;i<12;i++){const a=i/12*6.283,s=new THREE.Sprite(new THREE.SpriteMaterial({map:ft,color:'#ffb060',opacity:.30,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));s.scale.setScalar(8.5);s.position.set(Math.sin(a)*21.2,4.4,Math.cos(a)*21.2);G.add(s)}DUN.tn=[I.material,Q.material,w.material,F.material];DUN.add(G);DUN.pil=G;delete DUN.late};DUN.pil=new THREE.Group();
}
/* ========== 5. 바오 조립 ========== */
let DOG=new THREE.Group();SC.add(DOG);let guest=false;             // guest: 지금 다루는 강아지가 바오가 아니라 친구
let B={},furU={uBig:{value:1},uSun:{value:SUN},uSunC:{value:new THREE.Color(1,.93,.81).multiplyScalar(1.02)},uSky:{value:new THREE.Color(.66,.685,.72)},uGnd:{value:new THREE.Color(.53,.515,.47)},uN:{value:28},uDens:{value:1.28},uBreath:{value:0},uTime:{value:0},uLenMul:{value:1},uJaw:{value:0},uCloth:{value:0},uTouch:{value:new THREE.Vector4()},
  uLagP:{value:BN.map(()=>V(0,0,0))},uLagL:{value:BN.map(()=>V(0,0,0))},uLagA:{value:BN.map(()=>V(0,0,0))}};
let furGeo,skel,CLOTH,clothU,LIDS=[],MOUTH;
function bodyGeo(h,paint){
  const{P,T}=skinMesh(h),nv=P.length;
  const nb=Array.from({length:nv},()=>new Set());for(let i=0;i<T.length;i+=3){const a=T[i],b=T[i+1],c=T[i+2];nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b)}
  const NB=BN.length,par=BN.map(n=>BN.indexOf(BONES[n].p));let W=[],pos=[],nor=[],tags=[];
  for(const p of P){
    const g=grad(...p),d=new Float32Array(NB).fill(9);let bd=9,bt='',bi=0;
    for(const q of PRIM){const e=dist(q,...p),i=BN.indexOf(q.n);if(e<d[i])d[i]=e;if(e<bd){bd=e;bt=q.tag;bi=i}}
    const w=new Float32Array(NB);for(let i=0;i<NB;i++)if(i===bi||par[i]===bi||par[bi]===i)w[i]=Math.exp(-(d[i]-bd)/.05);
    W.push(w);pos.push(...p);nor.push(...g);tags.push(bt);
  }
  const norm=w=>{let s=0;for(const v of w)s+=v;for(let i=0;i<NB;i++)w[i]/=s};W.forEach(norm);
  for(let r=0;r<7;r++)W=W.map((w,i)=>{const o=new Float32Array(NB),k=1/nb[i].size;for(const j of nb[i])for(let b=0;b<NB;b++)o[b]+=W[j][b]*k;for(let b=0;b<NB;b++)o[b]=w[b]*.4+o[b]*.6;return o});
  let F=P.map((p,i)=>{const g=[nor[3*i],nor[3*i+1],nor[3*i+2]];return furAt(p,g,tags[i])});
  for(let r=0;r<3;r++)F=F.map((f,i)=>{                    // 경계가 튀지 않게 이웃과 섞기
    const n=[...nb[i]],av=k=>n.reduce((s,j)=>s+F[j][k],0)/n.length,a3=k=>[0,1,2].map(c=>n.reduce((s,j)=>s+F[j][k][c],0)/n.length);
    const bare=f.len<.004;return{len:bare?0:f.len*.5+av('len')*.5,curl:f.curl*.5+av('curl')*.5,comb:mix(f.comb,a3('comb'),.6),tip:r?f.tip:mix(f.tip,a3('tip'),.35),root:r?f.root:mix(f.root,a3('root'),.35)}});
  const si=[],sw=[],fu=[],co=[],ti=[],ro=[];
  P.forEach((p,i)=>{
    const o=[...W[i].keys()].sort((a,b)=>W[i][b]-W[i][a]).slice(0,4),s=o.reduce((q,b)=>q+W[i][b],0);si.push(...o);sw.push(...o.map(b=>W[i][b]/s));
    const g=[nor[3*i],nor[3*i+1],nor[3*i+2]];let ao=0;for(const h of[.12,.28,.5])ao+=cl(field(p[0]+g[0]*h,p[1]+g[1]*h,p[2]+g[2]*h)/h)/3;
    const f=F[i],dt=f.comb[0]*g[0]+f.comb[1]*g[1]+f.comb[2]*g[2];
    fu.push(f.len,.30+.70*ao,f.curl,tags[i]==='body'||tags[i]==='bust'?ss(.35,-.2,Math.abs(p[2]-.1)-.4):tags[i]==='muzzle'||tags[i]==='head'?-ss(MY-.005,MY-.055,p[1]-HC[1])*ss(.02,.24,p[2]-HC[2]):0);co.push(...f.comb.map((v,a)=>v-dt*g[a]));ti.push(...f.tip);ro.push(...f.root);
  });
  const at=(a,n)=>new THREE.Float32BufferAttribute(a,n);
  const base=new THREE.BufferGeometry();base.setIndex(T);base.setAttribute('position',at(pos,3));base.setAttribute('normal',at(nor,3));base.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));base.setAttribute('skinWeight',at(sw,4));
  const furGeo=new THREE.InstancedBufferGeometry();furGeo.setIndex(base.index);for(const k in base.attributes)furGeo.setAttribute(k,base.attributes[k]);
  furGeo.setAttribute('aFur',at(fu,4));furGeo.setAttribute('aComb',at(co,3));furGeo.setAttribute('aTip',at(ti,3));furGeo.setAttribute('aRoot',at(ro,3));
  furGeo.setAttribute('aLayer',new THREE.InstancedBufferAttribute(Float32Array.from({length:MAXL+1},(_,i)=>i),1));
  return{base,fur:furGeo,P,tags,nor};
}
let WARP=null;                                            // 견종 체형: {f:점 옮기기, hs:머리 배율, eye:눈동자 색}
function assemble(geo){
  const base=geo.base,NB=BN.length,at=(a,n)=>new THREE.Float32BufferAttribute(a,n);furGeo=geo.fur;
  for(const n of BN){const b=new THREE.Bone(),d=BONES[n],q=d.p?BONES[d.p].a:[0,0,0];b.position.set(d.a[0]-q[0],d.a[1]-q[1],d.a[2]-q[2]);b.userData.p0=b.position.clone();B[n]=b;(d.p?B[d.p]:DOG).add(b)}
  DOG.updateMatrixWorld(true);skel=new THREE.Skeleton(BN.map(n=>B[n]));
  const M=new THREE.ShaderMaterial({uniforms:furU,vertexShader:furVert,fragmentShader:furFrag,defines:{NB,NOGRADE:1},transparent:true,depthWrite:true});
  const fur=new THREE.SkinnedMesh(furGeo,M);fur.frustumCulled=false;fur.bind(skel,new THREE.Matrix4());DOG.add(fur);
  if(!guest){clothU={...furU,uOut:{value:.098},uC1:{value:new THREE.Color()},uC2:{value:new THREE.Color()},uC3:{value:new THREE.Color()},uPat:{value:0},uMetal:{value:0}};
  const cg=new THREE.BufferGeometry();cg.setIndex(base.index);for(const k of['position','normal','skinIndex','skinWeight'])cg.setAttribute(k,base.attributes[k]);for(const k of['aFur','aComb','aTip','aRoot'])cg.setAttribute(k,furGeo.attributes[k]);
  CLOTH=new THREE.SkinnedMesh(cg,new THREE.ShaderMaterial({uniforms:clothU,vertexShader:clothVert,fragmentShader:clothFrag,defines:{NB},side:THREE.DoubleSide}));CLOTH.frustumCulled=false;CLOTH.visible=false;CLOTH.bind(skel,new THREE.Matrix4());DOG.add(CLOTH)}
  const sh=new THREE.SkinnedMesh(base,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));sh.castShadow=true;sh.frustumCulled=false;sh.bind(skel,new THREE.Matrix4());DOG.add(sh);
  setLayers(guest?10:30);
  const put=(g,m,b,p)=>{const o=new THREE.Mesh(g,m),a=BONES[b].a;if(WARP){p=WARP.f(p,b==='head'?1:0,0);o.scale.setScalar(WARP.hs)}o.position.set(p[0]-a[0],p[1]-a[1],p[2]-a[2]);B[b].add(o);return o};
  const std=(c,r,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:0,...o});
  // 눈
  const ec=document.createElement('canvas');ec.width=ec.height=128;{const x=ec.getContext('2d',{willReadFrequently:true});x.fillStyle='#0d0806';x.fillRect(0,0,128,128);const g=x.createRadialGradient(64,64,6,64,64,40);g.addColorStop(0,'#050303');g.addColorStop(.5,'#080404');g.addColorStop(.62,'#1c0f09');g.addColorStop(.9,'#120a07');g.addColorStop(1,'#0d0705');x.fillStyle=g;x.fillRect(0,0,128,128);if(WARP&&WARP.eye){x.fillStyle=WARP.eye;x.beginPath();x.arc(64,64,40,0,7);x.fill();x.strokeStyle='#0d0806';x.lineWidth=6;x.stroke();x.fillStyle='#050303';x.beginPath();x.arc(64,64,19,0,7);x.fill()}}
  const et=new THREE.CanvasTexture(keepPx(ec));et.colorSpace=THREE.SRGBColorSpace;
  for(const s of[1,-1]){
    const e=EYE[s],G=new THREE.SphereGeometry(ER,32,24),P_=G.attributes.position,U=G.attributes.uv;for(let i=0;i<P_.count;i++)U.setXY(i,.5+P_.getX(i)/ER*.42,.5+P_.getY(i)/ER*.42);
    const o=put(G,new THREE.MeshPhysicalMaterial({map:et,roughness:.08,clearcoat:1,clearcoatRoughness:.03}),'head',e.c);
    const look=V(...e.n);look.x*=.55;look.y*=.4;o.lookAt(V(0,0,0));o.quaternion.setFromUnitVectors(V(0,0,1),look.normalize());
    const gl=new THREE.MeshBasicMaterial({color:'#fff'});const c1=new THREE.Mesh(new THREE.SphereGeometry(ER*.17,12,8),gl);c1.position.set(ER*.30,ER*.40,ER*.80);c1.scale.z=.35;const c2=new THREE.Mesh(new THREE.SphereGeometry(ER*.08,10,8),new THREE.MeshBasicMaterial({color:'#b9c9d4'}));c2.position.set(-ER*.28,-ER*.32,ER*.86);c2.scale.z=.35;o.add(c1,c2);
    const rimM=std('#1d1310',.6);
    const rm=put(new THREE.TorusGeometry(ER*.88,ER*.17,10,36),rimM,'head',e.c.map((v,i)=>v+[look.x,look.y,look.z][i]*ER*.50));if(WARP){for(const q of[o,rm])q.scale.setScalar(WARP.hs*WARP.eyeK);rm.position.copy(o.position).addScaledVector(look,ER*.5*WARP.hs*WARP.eyeK)}rm.quaternion.copy(o.quaternion);LIDS.push(o,rm);
  }
  // 코: 윗변이 넓은 둥근 사각형 + 콧구멍
  {const G=new THREE.SphereGeometry(1,40,28),p=G.attributes.position,c=[];
    for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const q=Math.pow(Math.abs(x)**2.6+Math.abs(y)**2.6+Math.abs(z)**2.6,-1/2.6);x*=q;y*=q;z*=q;x*=1+.20*y;let dk=1;
      for(const s of[1,-1]){const d=Math.hypot((x-s*.46)/.8,(y+.12)/1.05,(z-.8)*.8);const h=Math.exp(-((d/.25)**2));z-=h*.42;dk*=1-h*.85}
      z-=Math.exp(-((x/.05)**2))*.10*(y<.35?1:0)*(z>0?1:0);const nz=(Math.sin(x*61+y*37)*Math.sin(y*71-x*23))*.006;
      p.setXYZ(i,x*.078,y*.062,(z+nz)*.060);c.push(dk,dk,dk)}
    G.setAttribute('color',at(c,3));G.computeVertexNormals();put(G,std('#4a3531',.42,{vertexColors:true}),'head',[NOSE[0],NOSE[1],NOSE[2]-.018])}
  // 입술선
  {const c=new THREE.CatmullRomCurve3(LIP.map(p=>WARP?WARP.f(p,1,0):p).map(p=>V(p[0]-BONES.head.a[0],p[1]-BONES.head.a[1],p[2]-BONES.head.a[2]-.004)));const o=new THREE.Mesh(new THREE.TubeGeometry(c,24,.0062,8),std('#1b1213',.5));B.head.add(o);
   const p=lipPt(0),o2=put(new THREE.SphereGeometry(1,16,12),std('#1b1213',.5),'head',[p[0],p[1]-.004,p[2]-.004]);o2.scale.set(.030,.0105,.012).multiplyScalar(WARP?WARP.hs:1)}
  // 벌린 입: 까만 입술 안에 분홍 혀
  {const p=WARP?WARP.f(lipPt(0),1,0):lipPt(0);MOUTH=new THREE.Group();MOUTH.position.set(p[0]-BONES.head.a[0],p[1]-BONES.head.a[1]-.006,p[2]-BONES.head.a[2]+.002);B.head.add(MOUTH);
   const g=new THREE.SphereGeometry(1,24,16),a=new THREE.Mesh(g,std('#1a1012',.55)),b=new THREE.Mesh(g,std('#e58a92',.45));a.scale.set(.082,.058,.028);a.position.y=-.046;b.scale.set(.058,.050,.030);b.position.set(0,-.058,.013);MOUTH.add(a,b);MOUTH.visible=false}
  // 발바닥 젤리
  if(!guest){const pm=std('#2b2224',.7),pg=new THREE.SphereGeometry(1,18,12);for(const q of PADS)put(pg,pm,q.b,q.c).scale.set(...q.r)}
}
let furMe=null,furHi=null,furLo=null,furFar=false;
function build(){Object.assign(furU,{tS:{value:strandTex(512)},tC:{value:clumpTex(256,22)}});assemble(bodyGeo(.057));furHi=furGeo;furLo=bodyGeo(.078).fur;DOG.traverse(o=>{if(o.geometry===furGeo)furMe=o})}
// 화면에 보이는 크기에 맞춰 털 겹 수와 몸 조각 수를 고름. 멀리서 30겹을 다 그리면 티는 안 나고 느리기만 함
let furCap=30;function furLod(){if(guest||!furMe)return;const px=innerHeight*DPR/(2*Math.tan(CAM.fov*Math.PI/360)*Math.max(3,CAM.position.distanceTo(va.set(D.x,D.y+1.3,D.z))))*(D.big||1),far=furFar?px<135:px<115;
  if(far!==furFar){furFar=far;furGeo=furMe.geometry=far?furLo:furHi;setLayers(layers)}const n=Math.round(cl(px*.115+3.5,8,furCap));if(Math.abs(n-layers)>1||n===furCap&&n!==layers)setLayers(n)}
function setLayers(n){furU.uN.value=n;furGeo.instanceCount=n+1;if(!guest)layers=layersMe=n}
let layers=30,layersMe=30;

/* ========== 6. 털 관성: 뼈마다 늦게 따라오는 용수철 ========== */
const mkLag=()=>BN.map(()=>({p:null,o:V(0,0,0),v:V(0,0,0),q:new THREE.Quaternion(),w:V(0,0,0)}));let LAG=mkLag();
const tp=V(0,0,0),tq=new THREE.Quaternion(),dq=new THREE.Quaternion(),tv=V(0,0,0),e1=V(0,0,0),iq=new THREE.Quaternion(),pv=V(0,0,0);
function furLag(dt){
  const h=dt/3,k=230,c=11;
  BN.forEach((n,i)=>{
    const L=LAG[i],b=B[n];b.getWorldPosition(tp);b.getWorldQuaternion(tq);
    if(!L.p||L.p.distanceToSquared(tp)>4){L.p=tp.clone();L.o.copy(tp);L.v.set(0,0,0);L.q.copy(tq)}
    pv.copy(tp).sub(L.o).multiplyScalar(.72/Math.max(dt,.001));L.o.copy(tp);
    for(let s=0;s<3;s++){
      tv.copy(tp).sub(L.p).multiplyScalar(k).addScaledVector(L.v,-c).addScaledVector(pv,c);L.v.addScaledVector(tv,h);L.p.addScaledVector(L.v,h);
      dq.copy(tq).multiply(iq.copy(L.q).invert());if(dq.w<0)dq.set(-dq.x,-dq.y,-dq.z,-dq.w);
      e1.set(dq.x,dq.y,dq.z).multiplyScalar(2);tv.copy(e1).multiplyScalar(k).addScaledVector(L.w,-c);L.w.addScaledVector(tv,h);
      const a=L.w.length()*h;if(a>1e-6){dq.setFromAxisAngle(e1.copy(L.w).normalize(),a);L.q.premultiply(dq).normalize()}
    }
    dq.copy(L.q).multiply(iq.copy(tq).invert());if(dq.w<0)dq.set(-dq.x,-dq.y,-dq.z,-dq.w);
    furU.uLagP.value[i].copy(tp);furU.uLagL.value[i].copy(L.p).sub(tp).clampLength(0,.35);furU.uLagA.value[i].set(dq.x,dq.y,dq.z).multiplyScalar(2).clampLength(0,1.2);
  });
}

/* ========== 7. 다리: 발이 땅을 짚으면 그 자리에 고정(미끄러짐 없음) ========== */
const vsub=(a,b)=>V(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const basis=(a,n,m)=>{const c=V(0,0,0).crossVectors(a,n);return(m||new THREE.Matrix4()).makeBasis(a,n,c)};
// 순서: 왼뒤, 왼앞, 오른뒤, 오른앞
const mkLegs=()=>[['L',0],['L',1],['R',0],['R',1]].map(([S,fr],i)=>{
  const s=S==='L'?1:-1,nm=fr?['arm'+S,'fore'+S,'hand'+S]:['thigh'+S,'shank'+S,'foot'+S],a=BONES[nm[0]].a,b=BONES[nm[1]].a,c=BONES[nm[2]].a;
  const d1=vsub(b,a),d2=vsub(c,b),n=V(0,0,0).crossVectors(d1,d2);n.addScaledVector(d1,-n.dot(d1)/d1.lengthSq()).normalize();
  const n2=n.clone().addScaledVector(d2,-n.dot(d2)/d2.lengthSq()).normalize(),C=[s*.255,0,fr?.58:-.78];if(WARP){const q=WARP.f([C[0],.05,C[2]],0,0);C[0]=q[0];C[2]=q[2]}
  return{i,s,fr,nm,l1:d1.length(),l2:d2.length(),sg:Math.sign(n.x),m1:basis(d1.normalize(),n).clone().transpose(),m2:basis(d2.normalize(),n2).clone().transpose(),
    C,off:vsub(c,C),p:V(C[0],0,C[2]),from:V(0,0,0),to:V(0,0,0),down:true,st:.5,step:0,sf:V(0,0,0),roll:0,ph:0};
});
let LEGS=mkLegs();
//        걸음 순서(왼뒤, 왼앞, 오른뒤, 오른앞), 땅에 닿는 비율, 발 드는 높이
const GAIT=[{o:[0,.25,.5,.75],b:.62,h:.17},                 // 걷기: 네 발이 하나씩 차례로
            {o:[0,.5,.5,1],b:.46,h:.24},                    // 빠른 걸음: 대각선 두 발씩
            {o:[0,.62,.13,1.50],b:.29,h:.36}];              // 달리기: 뒷발 둘 -> 앞발 둘, 공중에 뜨는 순간
const mkDog=()=>({x:0,z:0,y:0,vy:0,yaw:0,yr:0,v:0,acc:0,g:0,phase:0,air:false,crouch:0,land:0,sit:0,wantSit:false,bark:9,barks:0,jaw:0,pet:0,petV:0,shake:9,wag:.35,wagP:0,look:[0,0],lookTo:[0,0],lookAt:1.5,watch:null,blinkAt:1.6,blink:0,earAt:2.5,earT:9,earS:1,pant:0,happy:0,lean:0,tuck:0,lunge:0,headY:0,headX:0,bodyY:0,spin:false,act:null,stand:0,standW:0,standT:0,armed:false,twist:0,wa:0,wx:0,wy:0,thrust:0,busy:null,bt:0,pee:0,poo:0,ps:1,kick:0,gy:0,hang:0,per:0,bow:0,bowW:0,hop:null,reg:0,leap:0,climb:null,cph:0,cdx:0,cdy:1,tailUp:0,t2:0,t3:0,kh:1,sp:1,kl:1,wet:0});let D=mkDog();
const ZERO=()=>({x:0,z:0,y:0,vy:0,v:0,yaw:0,yr:0,air:false,crouch:0,gy:0,hang:0,per:0,bow:0,bowW:0,hop:null,reg:0,leap:0,climb:null,wet:0,wetT:0,tuck:0,headX:0,headY:0});
const gl=(a,b,g)=>a+(b-a)*g,damp=(r,dt)=>1-Math.exp(-r*dt),angd=a=>{a%=6.28319;return a>Math.PI?a-6.28319:a<-Math.PI?a+6.28319:a};
const m4=new THREE.Matrix4(),m5=new THREE.Matrix4(),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),qc=new THREE.Quaternion(),qd=new THREE.Quaternion(),va=V(0,0,0),vb=V(0,0,0),vc=V(0,0,0),vd=V(0,0,0),ve=V(0,0,0),side=V(0,0,0),X1=V(1,0,0),Y1=V(0,1,0),Z1=V(0,0,1);
const neutral=(L,out,x=D.x,z=D.z,yaw=D.yaw)=>{
  const sx=L.C[0]*(1+(L.fr?0:.30)*D.sit+(L.fr?0:.28)*D.stand)*(1-.42*D.per),sz=L.C[2]+D.kh*((L.fr?0:.40)*D.stand+(L.fr?-.19:.33)*D.sit+(L.fr?-.06:.26)*D.poo-(L.fr?0:.15)*Math.min(1,D.v/1.6)+(L.fr?.30:0)*D.bow),c=Math.cos(yaw),s=Math.sin(yaw);
  return out.set(x+sx*c+sz*s,0,z-sx*s+sz*c)};
let onStep=()=>{};
function legsPlan(dt){
  const v=Math.abs(D.v),g=D.g,i=g<1?0:1,k=g-i,A=GAIT[i],Bg=GAIT[i+1],beta=gl(A.b,Bg.b,k),h=gl(A.h,Bg.h,k)*D.kh;
  const f=Math.min(D.kh<.8?7.5:5.2,Math.max(1.25,beta*v/(.66*Math.max(.5,D.kh)))),mv=v>.14&&!D.air;
  if(mv)D.phase=(D.phase+f*dt)%1;
  if(D.climb&&D.climb.ph!=='perch'){for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0;L.roll*=1-damp(12,dt)}return}
  for(const L of LEGS){
    if(L.fr&&D.stand>.12){L.down=false;L.step=0;neutral(L,va);va.y=.5;L.p.lerp(va,damp(20,dt));L.roll*=1-damp(12,dt);continue}
    if(!L.fr&&D.stand>.5&&(!mv||D.spin)){neutral(L,va);if(D.spin){L.p.lerp(va,damp(30,dt));L.p.y=.05;L.down=false;L.step=0;continue}}
    let ph=(D.phase+gl(A.o[L.i],Bg.o[L.i],k))%1;L.ph=ph;
    if(D.air){L.down=false;L.step=0;neutral(L,va);const t=D.tuck;va.x+=Math.sin(D.yaw)*(L.fr?.20:-.26)*t;va.z+=Math.cos(D.yaw)*(L.fr?.20:-.26)*t;va.y=D.y+(L.fr?.20:.10)*t;L.p.lerp(va,damp(22,dt));L.p.y=Math.max(L.p.y,0);L.roll+=(.7*t-L.roll)*damp(14,dt);continue}
    if(mv){
      L.step=0;
      if(ph<beta){
        if(!L.down){L.down=true;L.p.y=0;onStep(L,v)}
        L.st=ph/beta;L.roll+=((L.st>.6?(L.st-.6)/.4:0)*(L.fr?1:.85)*(.35+.45*Math.min(1,v/5))-L.roll)*damp(26,dt);
        // 방향을 확 틀어 발이 너무 멀어지면 그 자리에서 새로 딛기
        if(neutral(L,va).distanceTo(L.p)>.62*Math.max(.55,D.kh)){L.down=false;L.from.copy(L.p)}
      }else{
        if(L.down){L.down=false;L.from.copy(L.p)}
        const s=(ph-beta)/(1-beta),T=(1-s)*(1-beta)/f,yw=D.yaw+D.yr*T,ah=D.v*T+D.v*beta/(2*f);
        neutral(L,L.to,D.x+Math.sin(yw)*ah,D.z+Math.cos(yw)*ah,yw);
        const e=s*s*(3-2*s),lf=Math.sin(Math.PI*Math.min(1,s**.85));L.p.lerpVectors(L.from,L.to,e);L.p.y=h*(L.fr?1:.72)*lf*Math.min(1,.45+v/3);
        L.roll+=((s<.5?(L.fr?1.05:.58):-.10)*(.35+.65*Math.min(1,v/4))-L.roll)*damp(20,dt);
      }
    }else if(!L.fr&&D.pee>.02&&L.s===D.ps){                 // 쉬: 한쪽 뒷다리 들기
      neutral(L,va);va.y=.12*Math.min(1,D.pee*3);L.down=false;L.step=0;L.p.lerp(va,damp(18,dt));L.roll*=1-damp(10,dt);   // 나머지는 legIK에서
    }else if(!L.fr&&D.kick>0){                              // 응가 뒤 뒷발차기
      neutral(L,va);const w=Math.max(0,Math.sin(D.kick*15+(L.s>0?0:Math.PI)));va.x-=Math.sin(D.yaw)*.42*w;va.z-=Math.cos(D.yaw)*.42*w;va.y=.20*w;L.down=false;L.step=0;L.p.lerp(va,damp(30,dt));L.roll+=(.9*w-L.roll)*damp(26,dt);
    }else{                                                  // 멈춤: 흐트러진 발만 한 걸음씩 제자리로
      neutral(L,va);
      if(L.step>0){L.step+=dt/.20;const s=Math.min(1,L.step);L.p.lerpVectors(L.sf,va,s*s*(3-2*s));L.p.y=.13*Math.sin(Math.PI*s);L.roll+=(.5*Math.sin(Math.PI*s)-L.roll)*damp(25,dt);if(s>=1){L.step=0;L.down=true;L.p.y=0;onStep(L,.4)}}
      else{L.roll*=1-damp(18,dt);if(!L.down||Math.hypot(L.p.x-va.x,L.p.z-va.z)>.07){const busy=LEGS.filter(q=>q.step>0);if(!L.down||(busy.length<2&&!busy.some(q=>q.fr===L.fr))){L.step=.001;L.sf.copy(L.p);if(!L.down)L.sf.y=0}}else L.p.y=0}
    }
  }
}
function legIK(L){
  const[b1,b2,b3]=L.nm.map(n=>B[n]);b1.parent.updateWorldMatrix(false,false);
  va.setFromMatrixPosition(m4.multiplyMatrices(b1.parent.matrixWorld,m5.makeTranslation(b1.position.x,b1.position.y,b1.position.z)));
  const pit=L.roll-(L.fr?0:.95*D.sit);qc.setFromAxisAngle(Y1,D.yaw).multiply(qb.setFromAxisAngle(X1,pit));
  vb.copy(L.off).applyQuaternion(qc).add(L.p);vb.y+=D.gy;                // 발목 목표 위치
  side.set(Math.cos(D.yaw),0,-Math.sin(D.yaw));
  if(!L.fr&&D.pee>0&&L.s===D.ps){                             // 쉬: 엉덩이에서 다리 전체를 옆으로 벌리고 무릎을 접기
    const k=D.pee*D.pee*(3-2*D.pee),A=L.s*(1.22+.025*Math.sin(D.bt*8))*k;
    qa.setFromAxisAngle(Y1,D.yaw).multiply(qb.setFromAxisAngle(Z1,A));
    vc.set(0,-.60,-.30).applyQuaternion(qa).add(va);vb.lerp(vc,k);
    side.set(1,0,0).applyQuaternion(qa);qc.copy(qa).multiply(qb.setFromAxisAngle(X1,pit+.55*k));
  }
  if(L.fr&&D.stand>0){                                        // 두 발 서기: 앞발 -> 자루(없으면 가슴 앞)
    const k=D.stand*D.stand*(3-2*D.stand);qa.setFromAxisAngle(Y1,D.yaw);
    if(D.armed&&D.bw){const b=D.bw;if(L.s===D.sd)vc.set(0,-.02,-.06);else vc.set(-.03*D.sd,b.o.ny||0,gl(b.o.z0,b.o.z1,b.dr)-.05);vc.multiplyScalar(WPN.scale.x);vc.applyQuaternion(WPN.quaternion).add(WPN.position)}else if(D.armed&&D.staff){if(L.s===D.sd)vc.set(0,-.06,-.05).applyQuaternion(WPN.quaternion).add(WPN.position);else{const w=cl((D.wx-.2)/.8);vc.set(-.26*D.sd,-.20+.42*w,.34+.34*w).applyQuaternion(qa).add(va)}}else if(D.armed&&D.dual){const w=L.s>0?WPN:WP2;vc.set(0,-.05,-.05).applyQuaternion(w.quaternion).add(w.position)}else if(D.armed){vc.set(L.s*.075,L.s>0?.02:-.17,-.07).applyQuaternion(WPN.quaternion).add(WPN.position)}
    else{vc.set(L.s*.16,-.42+.03*Math.sin(D.bt*3),.36).applyQuaternion(qa).add(va)}
    vb.lerp(vc,k);qb.copy(qa).multiply(qd.setFromAxisAngle(X1,D.armed?-1.35:.5));qc.slerp(qb,k);
  }
  if(D.hang>0&&D.climb){                                      // 나무 타기: 네 발을 번갈아 나무껍질에 대고 버티기
    const c=D.climb,k=D.hang*D.hang*(3-2*D.hang),u=(D.cph+(L.fr?0:.5)+(L.s>0?0:.14))%1,up=u>.65,w=up?(u-.65)/.35:0,rel=up?gl(-.24,.24,w*w*(3-2*w)):gl(.24,-.24,u/.65),lf=up?Math.sin(w*Math.PI):0;
    const y=D.gy+(L.fr?2.62:.66)+rel*D.cdy,a=c.phi-(L.s*.27+rel*D.cdx)/c.R;trunkAt(c.T,y,a,.13+.16*lf,vc);vb.lerp(vc,k);
    qa.setFromAxisAngle(Y1,a+Math.PI);qb.copy(qa).multiply(qd.setFromAxisAngle(X1,-1.35+.5*lf));qc.slerp(qb,k);
  }
  vc.copy(vb).sub(va);const mx=(L.l1+L.l2)*.998,mn=Math.abs(L.l1-L.l2)+.05;let d=vc.length();if(d>mx||d<mn){d=cl(d,mn,mx);vc.setLength(d)}
  vc.multiplyScalar(1/d);side.multiplyScalar(L.sg);side.addScaledVector(vc,-side.dot(vc)).normalize();
  const ca=cl((L.l1*L.l1+d*d-L.l2*L.l2)/(2*L.l1*d),-1,1),sa=Math.sqrt(1-ca*ca);
  vd.crossVectors(vc,side).multiplyScalar(sa).addScaledVector(vc,ca);ve.copy(vc).multiplyScalar(d).addScaledVector(vd,-L.l1).normalize();
  b1.parent.getWorldQuaternion(qa).invert();qb.setFromRotationMatrix(basis(vd,side,m4).multiply(L.m1));b1.quaternion.copy(qa).multiply(qb);
  qa.copy(qb).invert();qb.setFromRotationMatrix(basis(ve,side,m4).multiply(L.m2));b2.quaternion.copy(qa).multiply(qb);
  b3.quaternion.copy(qb.invert()).multiply(qc);
}

/* ---------- 무기: 평소엔 입에 물고, 두 발로 서면 앞발로 쥠 ---------- */
const WPN=new THREE.Group();WPN.visible=false;SC.add(WPN);        // 날은 +y 방향, 손잡이는 원점
const mq=new THREE.Quaternion(),pq=new THREE.Quaternion(),mp=V(0,0,0),pp=V(0,0,0);
// 날이 머리·목·가슴·귀를 뚫으면 어깨 바깥쪽으로 필요한 만큼만 눕힘
const WHW={stick:.10,bone:.18,sword:.10,great:.18,hammer:.36,carrot:.18,axe:.45,spear:.14,royal:.16,wand:.24,candy:.24,star:.31,mush:.31,crystal:.24,moon:.32},wS=[['head',()=>[HC[0],HC[1]-.04,HC[2]],.50],['neck',()=>[0,1.64,.72],.36],['chest',()=>[0,1.36,.36],.46],['waist',()=>[0,1.30,-.10],.42],['earL',()=>[.425,1.92,.945],.17],['earR',()=>[-.425,1.92,.945],.17]].map(([b,p,r])=>({b,p,r,c:V(0,0,0),l:null})),wA=V(0,0,0),wB=V(0,0,0),wQ=new THREE.Quaternion(),wU=new THREE.Quaternion();
function wGap(h,q){const l=D.wl||1.4,hw=D.wh||.12;wA.set(0,1,0).applyQuaternion(q);let g=9;for(const s of wS){wB.copy(s.c).sub(h);const t=cl(wB.dot(wA),.16,l*1.03);g=Math.min(g,wB.addScaledVector(wA,-t).length()-s.r-(hw>.3?(t>.8?hw:.07):hw*Math.min(1,t/.5)))}return g}
function weaponPose(dt=1/60){
  if(!D.armed)return;
  // 입: 옆으로 물기. wa(-1~1)에 따라 날이 앞쪽으로 살짝 기욺
  mp.set(0,HC[1]+MY-.045,HC[2]+.44).sub(ve.set(...BONES.head.a));B.head.localToWorld(mp);
  B.head.getWorldQuaternion(mq);mq.multiply(qd.setFromAxisAngle(Y1,-.30-D.thrust*1.15)).multiply(qb.setFromAxisAngle(Z1,-1.5708));
  // 앞발: 어깨 앞에서 wx 각도로(뒤로 젖힘 -, 앞으로 내려침 +), wa 만큼 옆으로 눕힘
  B.chest.localToWorld(pp.set(0,-.10,.62));qa.setFromAxisAngle(Y1,D.yaw+D.wy);
  pq.copy(qa).multiply(qd.setFromAxisAngle(Z1,D.wa)).multiply(qb.setFromAxisAngle(X1,D.wx));
  ve.set(0,Math.cos(D.wx-.35)*.30-.04,.30+Math.sin(cl(D.wx,-.6,1.7))*.34).applyQuaternion(qa);pp.add(ve);
  WP2.visible=WPN.visible&&D.dual;if(D.bw||D.dual||D.staff)jobPose(dt);else if(D.stand>.05){for(const s of wS){if(!s.l)s.l=V(...s.p()).sub(vd.set(...BONES[s.b].a));B[s.b].localToWorld(s.c.copy(s.l))}
    if((D.wd||0)<.05&&(D.hs||0)<.05||Math.abs(D.wa)>.3){if(D.wa>.08)D.ws=-1;else if(D.wa<-.08)D.ws=1}const s=D.ws||1;wU.copy(qa).multiply(qd.setFromAxisAngle(Z1,-s*1.12)).multiply(qb.setFromAxisAngle(X1,.16));let f=0;
    // hold: 칼자루를 가슴 옆으로 내려 얼굴이 보이게
    if(D.hs>.002){vc.set(s*.40,-.34,-.12).applyQuaternion(qa);pp.addScaledVector(vc,D.hs)}vc.set(s,0,.35).applyQuaternion(qa);for(;f<1;f+=.05){wQ.copy(pq).slerp(wU,f);ve.copy(pp).addScaledVector(vc,.15*f);if(wGap(ve,wQ)>=0)break}
    D.wd=D.wd||0;D.hs=(D.hs||0)+((D.hold||0)-(D.hs||0))*damp(14,dt);D.wd=f>D.wd?Math.min(f,D.wd+22*dt):D.wd+(f-D.wd)*damp(12,dt);if(D.wd>.002){pq.slerp(wU,Math.min(1,D.wd));pp.addScaledVector(vc,.15*D.wd)}}else D.wd=D.hs=0;
  const k=ss(.25,.75,D.stand);{const z=D.bw?1.28:D.staff?1.30:D.dual?1.32:1.10;WPN.scale.setScalar(gl(1.05,z,k));WP2.scale.setScalar(gl(1.05,z,k))}WPN.position.lerpVectors(mp,pp,k);WPN.quaternion.slerpQuaternions(mq,pq,k);WPN.updateMatrixWorld(true);if(D.dual){WP2.position.lerpVectors(wB,wP2,k);WP2.quaternion.slerpQuaternions(wU,wQ2,k);WP2.updateMatrixWorld(true)}
}
/* 활(왼발로 잡고 오른발로 당김)과 쌍검(한 발에 하나씩)의 자세 */
const wP2=V(0,0,0),wQ2=new THREE.Quaternion(),wC=V(0,0,0);
function jobPose(dt){
  D.wd=D.hs=0;{const f=angd(D.yaw);if(!D.sd)D.sd=1;if(Math.abs(f)>.22&&Math.abs(f)<2.9)D.sd=f>0?1:-1;D.sv=(D.sv??D.sd)+(D.sd-(D.sv??D.sd))*damp(14,dt)}const s=D.sv;   // 카메라에 잘 보이는 쪽에 들기
  if(D.bw){const b=D.bw;b.dr+=((D.bdr||0)-b.dr)*damp((D.bdr||0)>b.dr?30:60,dt);b.ar=D.bar||0;bowStr(b.dr,b.ar);mq.multiply(qb.setFromAxisAngle(Y1,-1.5708));
    B.chest.localToWorld(pp.set(0,.02,.55));pq.copy(qa).multiply(qd.setFromAxisAngle(Z1,-s*.30+(D.wa||0)*.5)).multiply(qb.setFromAxisAngle(X1,(D.wx-.35)*.55-(D.bp||0)));pp.add(vc.set(s*.56,.20,.46-.18*(D.bp||0)).applyQuaternion(qa));return}
  if(D.staff){                                             // 지팡이: 몸 옆에 세워 들기
    pq.copy(qa).multiply(qd.setFromAxisAngle(Z1,s*((D.wa||0)*.5-.34))).multiply(qb.setFromAxisAngle(X1,D.wx*.85-.20));B.chest.localToWorld(pp.set(0,.06,.30));pp.add(vc.set(s*.60,.12+.10*Math.cos(D.wx),.14+.38*Math.sin(cl(D.wx,-.6,1.5))).applyQuaternion(qa));return}
  // 쌍검: 입에는 나란히 반대로 물기
  wB.copy(mp).addScaledVector(wA.set(0,1,0).applyQuaternion(mq),-.26);wU.copy(mq).multiply(qb.setFromAxisAngle(Z1,Math.PI));mp.addScaledVector(wA,.26);
  const set=(s,w,q,p)=>{q.copy(qa).multiply(qd.setFromAxisAngle(Z1,(D.wa||0)-s*.66)).multiply(qb.setFromAxisAngle(X1,w));B.chest.localToWorld(p.set(0,-.10,.62));wC.set(s*.50,Math.cos(w-.35)*.26-.10,.24+Math.sin(cl(w,-.6,1.7))*.34).applyQuaternion(qa);p.add(wC)};
  set(1,D.nx??D.wx,pq,pp);set(-1,D.ny??D.wx,wQ2,wP2)}

/* ========== 8. 몸: 걷기·달리기·점프·앉기·짖기·쓰다듬기를 부드럽게 섞기 ========== */
let earV={L:[0,0],R:[0,0]};
// 지금 있는 구역(reg: 0 공원, 1 마을, 2 놀이터, -1 들판) 안에 머물게 하기
function ringIn(o,cx,cz,lim,lo,mx){const x=o.x-cx,z=o.z-cz,r=Math.hypot(x,z)||.01,k=r>lim?Math.max(lim/r,1-mx/r):r<lo?Math.min(lo/r,1+mx/r):1;if(k!==1){o.x=cx+x*k;o.z=cz+z*k}}
function bound(dt){const mx=14*dt;if(D.arena)return ringIn(D,0,0,D.arena,0,mx);if(D.hop&&(D.air||D.crouch>0))return;const f=FENCES[D.reg];if(f)ringIn(D,f.x,f.z,f.R-2.1,0,mx);else{ringIn(D,0,0,OUTR,0,mx);for(const q of FENCES)ringIn(D,q.x,q.z,999,q.R+1.55,mx)}}
/* ---------- 나무 타기: 매달리기 -> 기어오르기 -> 가지에 앉기 -> 뛰어내리기 ---------- */
const PERCH=2.7;
function climbStart(T){
  const a=Math.atan2(D.x-T.x,D.z-T.z),bs=T.branch,d=angd(a-bs),e=bs+(d<0?-1:1)*.95;
  D.wantSit=false;D.climb={T,ph:'leap',t:0,phi:a,p0:a,p1:a+angd(e-a),R:1,x0:D.x,z0:D.z,yaw0:D.yaw,H:T.s*5.6+.27*T.s,k:0};D.v=0;D.cdx=0;D.cdy=1;onStep(null,'jump')}
function climbStep(inp,dt){
  const c=D.climb,T=c.T,top=c.H-1.25;c.t+=dt;D.v=0;D.yr*=1-damp(12,dt);D.acc*=1-damp(9,dt);
  const place=(y)=>{c.R=trunkR(T,y+1.5);trunkAt(T,y+1.5,c.phi,.02,va);return va};
  if(c.ph==='leap'){const u=Math.min(1,c.t/.46),e=u*u*(3-2*u);place(1.15);D.x=gl(c.x0,va.x,e);D.z=gl(c.z0,va.z,e);D.gy=1.15*e+.35*Math.sin(u*Math.PI);D.yaw=c.yaw0+angd(c.phi+Math.PI-c.yaw0)*e;D.hang=cl((u-.15)/.75);if(u>=1){c.ph='up';c.t=0;D.gy=1.15;onStep(null,'grab')}}
  else if(c.ph==='up'){
    const dy=top-1.15,da=(c.p1-c.p0)*c.R,len=Math.hypot(dy,da),sp=2.7*Math.min(1,.3+c.t*3);c.k=Math.min(1,c.k+sp*dt/len);D.cdx=da/len;D.cdy=dy/len;const q=Math.floor(D.cph*2);D.cph+=sp*dt/.74;if(Math.floor(D.cph*2)!==q)onStep(null,'bark_');
    D.gy=gl(1.15,top,c.k);c.phi=gl(c.p0,c.p1,c.k);place(D.gy);D.x=va.x;D.z=va.z;D.yaw=c.phi+Math.PI;D.hang=1;D.lean+=(-D.cdx*.35-D.lean)*damp(8,dt);
    if(c.k>=1){c.ph='mount';c.t=0;c.x0=D.x;c.z0=D.z;c.yaw0=D.yaw}}
  else if(c.ph==='mount'){const u=Math.min(1,c.t/.62),e=u*u*(3-2*u),r=PERCH*T.s;D.x=gl(c.x0,T.x+Math.sin(T.branch)*r,e);D.z=gl(c.z0,T.z+Math.cos(T.branch)*r,e);D.gy=gl(top,c.H,Math.min(1,e*1.35))+.40*Math.sin(u*Math.PI);D.yaw=c.yaw0+angd(T.branch-c.yaw0)*e;D.hang=1-cl((u-.05)/.6);
    if(u>=1){c.ph='perch';c.t=0;D.gy=c.H;D.hang=0;D.yaw=T.branch;D.land=.5;for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}onStep(null,'perch')}}
  else if(c.ph==='perch'){if(!c.sat&&c.t>.7){c.sat=1;D.wantSit=true}if(inp.m<.2||(!inp.user&&ball.t<c.t))c.rel=1;if(inp.m>.5&&c.t>.5&&c.rel)climbOff(inp)}
  else{const u=Math.min(1,c.t/.30);D.yaw=T.branch+c.off*u;D.crouch=.02;if(u>=1){D.crouch=0;D.y=D.gy;D.gy=0;D.climb=null;D.air=true;D.vy=5;D.v=D.leap=4.6;for(const L of LEGS){neutral(L,L.p);L.p.y=D.y;L.down=false}onStep(null,'jump')}}
}
function climbOff(inp){const c=D.climb;if(!c||c.ph!=='perch')return;let s=Math.random()<.5?1:-1;if(inp&&inp.m>.1)s=angd(Math.atan2(inp.x,inp.z)-c.T.branch)<0?-1:1;D.wantSit=false;D.sit=Math.min(D.sit,.4);c.off=1.3*s;c.ph='off';c.t=0}
function drive(inp,dt){                                     // inp:{x,z,m} 가고 싶은 방향과 세기(0~1)
  if(D.climb){climbStep(inp,dt);return}
  const m=inp.m;let want=0,turn=0;{const q=D.arena?0:waterDep(D.x,D.z);D.wet=q>.06?1:0;if(!D.leap)D.gy+=(-q*Math.min(1,D.kh)-D.gy)*damp(12,dt);if(Math.abs(D.gy)<.004&&!q)D.gy=0}
  if(m>.06){
    const a=angd(Math.atan2(inp.x,inp.z)-D.yaw),w=m<.72?gl(1.3,3.0,(m-.06)/.66):gl(3.0,7.6,ss(.72,.97,m));
    want=w*(D.moveK||1)*(D.wet?.72:1)*(Math.abs(a)>1.9?.28:1-.45*ss(.5,1.9,Math.abs(a)));turn=cl(a*7,-1,1)*gl(5.2,3.4,cl(D.v/7.6));
    if(Math.abs(a)<.12)turn=a*8;D.wantSit=false}
  if(D.sit>.25||D.busy)want=0;if(D.leap){want=D.leap;turn*=.3}
  if(D.hop){const h=D.hop;if(h.f){h.t+=dt;const x=D.x-h.f.x,z=D.z-h.f.z,r=Math.hypot(x,z)||1,q=(r-h.f.R)*(h.reg<0?-1:1);if(q>0){const c=Math.max(.45,Math.abs(Math.sin(D.yaw)*x+Math.cos(D.yaw)*z)/r);h.v=cl(q/Math.max(.1,.60-h.t)/c,2.6,11)}h.x=q>-.8}want=D.v=h.v;turn=cl(angd(D.hop.yaw-D.yaw)*9,-5,5)}
  const pv=D.v;D.v+=cl(want-D.v,-(m>.06?11:13)*dt,8.5*dt);D.acc+=((D.v-pv)/Math.max(dt,.001)-D.acc)*damp(9,dt);
  D.yr+=(turn-D.yr)*damp(13,dt);D.yaw+=D.yr*dt;
  D.g+=((D.v<3.1?0:D.v<5.2?ss(3.1,3.9,D.v):1+ss(5.2,6.3,D.v))-D.g)*damp(9,dt);
  D.x+=Math.sin(D.yaw)*D.v*dt;D.z+=Math.cos(D.yaw)*D.v*dt;
  const ox=D.x,oz=D.z;bound(dt);
  if(PARK.visible&&!(D.big>1.5))for(const h of HIT){const dx=D.x-h.x,dz=D.z-h.z,q=Math.hypot(dx,dz),k=h.r+.55;if(q<k){D.x=h.x+dx/q*k;D.z=h.z+dz/q*k}}
  const bump=Math.hypot(D.x-ox,D.z-oz);if(bump>1e-4&&!D.air)D.v=Math.max(0,D.v-bump/Math.max(dt,.001)*.35);   // 막히면 속도도 줄이기
  // 점프
  if(D.crouch>0){D.crouch-=dt;if(D.crouch<=0){D.crouch=0;D.air=true;D.vy=D.hop?12.6:9.2;onStep(null,'jump')}}
  if(D.air&&D.fly!=null){D.y=D.fly;D.vy=0;D.tuck+=(.7-D.tuck)*damp(12,dt)}else if(D.air){D.vy-=24*dt;if(D.hop&&D.hop.x&&D.vy<-1)D.vy=-1;D.y+=D.vy*dt;D.tuck+=((D.y>.25&&D.vy>-6?1:.15)-D.tuck)*damp(12,dt);if(D.y<=0&&D.vy<0){D.y=0;D.air=false;D.land=1;D.leap=0;if(D.hop){D.reg=D.hop.reg;D.hop=null;if(!guest&&ball.held){ball.reg=D.reg;ball.home.set(D.x+Math.sin(D.yaw)*4,0,D.z+Math.cos(D.yaw)*4)}}D.vy=0;D.tuck=0;for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}onStep(null,'land')}}
}
const jump=()=>{if(!D.air&&D.crouch<=0&&!D.busy&&!D.climb){D.wantSit=false;D.standT=0;D.crouch=.10;return true}},bark=()=>{if(D.bark>.75){D.bark=0;D.barks=0;return true}},sitDown=()=>{if(!D.air&&!D.busy&&(!D.climb||D.climb.ph==='perch'))D.wantSit=!D.wantSit};
let onBark=()=>{},onPotty=()=>{};
const PEE=2.9,POO=3.3;
const potty=k=>{                                            // k: 'pee' 쉬, 'poo' 응가
  if(D.busy||D.air||D.crouch>0||D.climb)return;D.busy=k;D.bt=0;D.wantSit=false;D.kick=0;D.stage=0;
  if(k==='pee'){let b=null,bd=5;for(const h of HIT){const d=Math.hypot(h.x-D.x,h.z-D.z);if(d<bd){bd=d;b=h}}D.ps=b?(Math.sin(Math.atan2(b.x-D.x,b.z-D.z)-D.yaw)>0?1:-1):-1}
  onPotty(k,'start')};
const pottyStop=()=>{if(D.busy){onPotty(D.busy,'stop');D.busy=null}};
function pottyStep(dt){
  D.kick=Math.max(0,D.kick-dt);
  if(D.busy&&D.v<.5&&D.sit<.2){D.bt+=dt;const pe=D.busy==='pee',n=pe?PEE:POO,mk=pe?[.75]:[1.05,1.65,2.2];
    if(D.stage<mk.length&&D.bt>mk[D.stage]){D.stage++;if(!guest)onPotty(D.busy,D.stage)}
    if(D.bt>n){const k=D.busy;D.busy=null;D.happy=3;if(k==='poo')D.kick=1.15;if(!guest)onPotty(k,'end')}}
  D.pee+=((D.busy==='pee'&&D.bt>.05?1:0)-D.pee)*damp(6.5,dt);D.poo+=((D.busy==='poo'&&D.bt>.02?1:0)-D.poo)*damp(6,dt);if(D.pee<.002)D.pee=0;if(D.poo<.002)D.poo=0}
function animate(t,dt){
  for(const n of BN)B[n].quaternion.identity();
  D.standT=Math.max(0,D.standT-dt);D.stand+=((D.standW||D.standT>0?1:0)-D.stand)*damp(D.standW?17:9,dt);if(D.stand<.003)D.stand=0;const SD=D.stand*D.stand*(3-2*D.stand);
  D.per+=((D.climb&&D.climb.ph==='perch'?1:0)-D.per)*damp(9,dt);D.bow+=(D.bowW-D.bow)*damp(9,dt);if(D.bow<.003)D.bow=0;const HK=D.hang*D.hang*(3-2*D.hang);
  D.land*=1-damp(9,dt);D.sit+=((D.wantSit&&D.v<.6?1:0)-D.sit)*damp(6.5,dt);if(D.sit<.002)D.sit=0;
  D.pet+=((D.petV>0?1:0)-D.pet)*damp(5,dt);D.petV=Math.max(0,D.petV-dt);D.happy=Math.max(0,D.happy-dt);
  pottyStep(dt);legsPlan(dt);
  const v=D.v,cy=6.28319*D.phase,w0=cl(1-D.g)*cl(v/1),w1=cl(1-Math.abs(D.g-1)),w2=cl(D.g-1),S=D.sit,br=Math.sin(t*(2.5+v*.5)),idle=cl(1-v/1.2);
  // 상하 움직임과 척추
  let y=-.028*cl(v/2)-.062*w2+.018*w0*Math.cos(2*cy-3.9)-.045*w1*Math.cos(2*(cy-1.45))+.085*w2*Math.cos(cy-5.6);
  const fl=.27*w2*Math.cos(cy-5.9),pit=.12*w2*Math.cos(cy-3.9)+.02*w1*Math.sin(2*cy);
  if(D.crouch>0)y-=.22*Math.sin(Math.min(1,(.10-D.crouch)/.10)*1.57);y-=.17*D.land*Math.sin(D.land*3);
  const jp=D.air?cl(-D.vy*.045,-.34,.30):0;
  const p=B.pelvis,P0=p.userData.p0;p.position.copy(P0);const tr=D.poo*Math.sin(t*47)*.006*(D.bt>.6?1:0);p.position.y+=(y*(1-HK)+.07*D.bow+.10*SD-.78*S-.47*D.poo-.05*D.pee+tr)*D.kh;p.position.z+=.02*S+.05*D.poo;p.position.x-=D.ps*.09*D.pee;
  const acc=cl(-D.acc*.010,-.09,.13)*(1-w2*.5);
  D.lean+=(cl(-D.yr*v*.018,-.24,.24)-D.lean)*damp(8,dt);
  const px=-1.47*HK+.42*D.bow*D.sp+pit*(1-SD)-fl*.55*(1-SD)-1.16*SD+D.lunge*.5-.66*S*D.sp-.44*D.poo+jp+acc,wx=fl*.65+.10*S+.34*D.poo+(D.air?-.10+.22*D.tuck:0),cx=fl*.45+.02*S+.10*D.poo;
  p.rotation.set(px,D.bodyY*.20+.05*w0*Math.sin(cy)-D.yr*.035,.035*w0*Math.sin(cy)+D.lean+D.ps*.20*D.pee);
  B.waist.rotation.set(wx+D.lunge*.18,D.bodyY*.40+D.yr*.045,-.02*w0*Math.sin(cy)-D.ps*.08*D.pee);B.chest.rotation.set(cx+D.lunge*.12,D.bodyY*.40+D.yr*.05-.04*w0*Math.sin(cy),-.03*w0*Math.sin(cy)-D.ps*.09*D.pee);
  // 두리번거리기, 볼 곳 바라보기
  if(D.watch){const a=angd(Math.atan2(D.watch.x-D.x,D.watch.z-D.z)-D.yaw),q=Math.hypot(D.watch.x-D.x,D.watch.z-D.z);D.lookTo=[cl(a,-1.15,1.15),cl(Math.atan2(2-D.watch.y,q),-.5,.55)]}
  else if(t>D.lookAt){D.lookAt=t+1.6+Math.random()*2.6;D.lookTo=v>1||Math.random()<.4?[0,0]:[(Math.random()-.5)*1.5,(Math.random()-.5)*.4]}
  const f=damp(D.watch?8:4,dt);D.look[0]+=((v>1&&!D.watch?D.yr*.16:D.lookTo[0])-D.look[0])*f;D.look[1]+=((v>1&&!D.watch?0:D.lookTo[1])-D.look[1])*f;
  const pc=px+wx+cx+1.32*HK;let ny=D.look[0]*.42,nx=-pc*.55+.16*w2+.05*w1+D.look[1]*.35+.012*br*idle,hy=D.look[0]*.55,hx=-pc*.42-.10*w2+D.look[1]*.6+.03*w0*Math.sin(2*cy)+.03*w1*Math.sin(2*cy+1),hz=-D.look[0]*.10-D.lean*.6;
  ny+=D.headY*.45;hy+=D.headY*.55;nx+=D.headX*.5;hx+=D.headX*.5;
  // 짖기
  D.bark+=dt;let bk=0;if(D.bark<.75){for(const s of[0,.32]){const q=(D.bark-s)/.24;if(q>0&&q<1)bk=Math.max(bk,Math.sin(q*Math.PI))}if(D.barks===0){D.barks=1;onBark(0)}else if(D.barks===1&&D.bark>=.32){D.barks=2;onBark(1)}}
  nx-=.20*bk;hx-=.16*bk;B.chest.rotation.x-=.07*bk;
  // 쓰다듬기: 고개를 손에 기대고 눈 감기
  hz+=D.pet*(.20*Math.sin(t*2.1)+.06);hx-=.14*D.pet;nx+=.05*D.pet;
  // 몸 털기
  D.shake+=dt;let sh=0;if(D.shake<1.7){sh=ss(0,.22,D.shake)*(1-ss(1.15,1.7,D.shake));const w=D.shake*30;hz+=.42*sh*Math.sin(w);B.neck.rotation.z=.26*sh*Math.sin(w-.4);B.chest.rotation.z+=.17*sh*Math.sin(w-.9);B.waist.rotation.z+=.10*sh*Math.sin(w-1.7);p.rotation.z+=.10*sh*Math.sin(w-2.5);hx+=.16*sh}
  B.neck.rotation.set(nx,ny,B.neck.rotation.z);B.head.rotation.set(hx,hy,hz);
  // 꼬리
  const joy=D.busy?0:Math.max(D.pet,cl(D.happy));D.wag+=((joy>.1?1:.30+.25*cl(v/3)+.25*S)-D.wag)*damp(4,dt);D.wagP+=dt*(4.5+15*D.wag);
  const tw=D.wag*.62*(1-.85*Math.max(D.poo,D.pee));B.tail1.rotation.set(D.tailUp+.35*S+.55*D.poo+.15*D.pee-.30*w2+.05*Math.sin(t*1.7)-y*.8,0,tw*Math.sin(D.wagP)+.5*sh*Math.sin(D.shake*30-3));B.tail2.rotation.set(D.t2-.2*w2,0,tw*.8*Math.sin(D.wagP-.7));B.tail3.rotation.set(D.t3-.15*w2,0,tw*.8*Math.sin(D.wagP-1.4));
  furU.uBreath.value=(.013+.010*cl(D.pant))*br;
  // 입: 달리면 헥헥, 짖으면 크게
  D.pant+=((v>5?1:joy>.4?.65:0)-D.pant)*damp(v>5?.7:1.1,dt);let jw=Math.max(bk,cl(D.pant)*(.55+.18*Math.sin(t*17)));if(ball.held&&!guest)jw=.72;if(D.armed&&D.stand<.6)jw=Math.max(jw,.42);D.jaw+=(jw-D.jaw)*damp(28,dt);
  furU.uJaw.value=D.jaw;MOUTH.visible=D.jaw>.05;MOUTH.scale.set(.8+.2*D.jaw,D.jaw,1);
  // 귀
  if(t>D.earAt){D.earAt=t+2.2+Math.random()*3.5;D.earT=0;D.earS=Math.random()<.5?1:-1}D.earT+=dt;
  const ew=D.earT<.5?Math.sin(D.earT*Math.PI*6)*(1-D.earT*2)*.22:0,a=furU.uLagA.value[BN.indexOf('head')],la=furU.uLagL.value[BN.indexOf('head')];
  for(const n of'LR'){const s=n==='L'?1:-1,r=earV[n],goal=s*a.z*.9+Math.abs(a.y)*.5+Math.abs(a.z)*.5-la.y*3.4+.16*w2+.10*bk-.10*D.pet;
    for(let k=0;k<2;k++){r[1]+=((goal-r[0])*360-r[1]*15)*dt/2;r[0]+=r[1]*dt/2}
    B['ear'+n].rotation.set(cl(a.x*.7+.30*w2+.1*w1,-.5,.6),0,s*(cl(r[0],-.35,1.6)+.02*Math.sin(t*2.2)+(D.earS===s?ew:0)))}
  // 눈
  if(t>D.blinkAt){D.blinkAt=t+1.8+Math.random()*3.4;D.blink=.2}D.blink=Math.max(0,D.blink-dt);
  const c=Math.max(D.blink>0?Math.sin((1-D.blink/.2)*Math.PI):0,sh*.95,D.pet>.35?cl(D.pet*1.5-.4):0,bk*.25,D.pee*.42,D.poo*(D.bt>.7&&D.bt<2.5?.95:.35));for(const l of LIDS)l.scale.y=1-.90*cl(c);
  if(DOG.scale.x!==1){DOG.scale.setScalar(1);furU.uBig.value=1}DOG.position.set(D.x,D.y+D.gy-.018,D.z);DOG.rotation.y=D.yaw;DOG.updateMatrixWorld(true);
  weaponPose(dt);for(const L of LEGS)legIK(L);DOG.updateMatrixWorld(true);if(D.armed&&D.stand<.5)weaponPose(0);
  furU.uTime.value=t;GT.value=t;furLag(dt);if(D.big>1.001&&!guest)bigPose();
}
/* ========== 9. 소리: 전부 코드로 생성 ========== */
const store={get(k,d){try{const v=localStorage.getItem('bao.'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('bao.'+k,JSON.stringify(v));return true}catch(e){return false}}};
let AC=null,OUT,NOISE,muted=store.get('mute',false);
function audio(){
  if(AC){if(AC.state==='suspended')AC.resume();return}
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC=new A();OUT=AC.createGain();OUT.gain.value=muted?0:.9;const c=AC.createDynamicsCompressor();c.threshold.value=-11;c.knee.value=8;c.ratio.value=5;c.attack.value=.003;c.release.value=.11;OUT.connect(c);c.connect(AC.destination);
  NOISE=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NOISE.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
}
const env=(g,t,a,p,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(p,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
function hiss(t,type,f,q,vol,a,d,f2){const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();s.buffer=NOISE;s.loop=true;b.type=type;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+a+d);b.Q.value=q;env(g,t,a,vol,d);s.connect(b);b.connect(g);g.connect(bus().vf);s.start(t,Math.random()*.8);s.stop(t+a+d+.05)}
function tone(t,type,f,vol,a,d,f2){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+a+d);env(g,t,a,vol,d);o.connect(g);g.connect(bus().vf);o.start(t);o.stop(t+a+d+.05)}
const SFX={
  splash(v){hiss(AC.currentTime,'bandpass',900+Math.random()*500,.9,.05+Math.min(.10,v*.014),.006,.13,420)},
  claw(){hiss(AC.currentTime,'bandpass',2100,1.6,.13,.004,.06,1300)},
  bark(n,p=1,vol=1){const t=AC.currentTime+.01,k=(n?1.07:1)*p,o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain(),sh=AC.createWaveShaper(),cu=new Float32Array(257);for(let i=0;i<257;i++)cu[i]=Math.tanh((i/128-1)*3);sh.curve=cu;
    for(const[q,m]of[[o,1],[o2,1.505]]){q.type='sawtooth';q.frequency.setValueAtTime(430*k*m,t);q.frequency.exponentialRampToValueAtTime(860*k*m,t+.045);q.frequency.exponentialRampToValueAtTime(390*k*m,t+.17);q.connect(sh);q.start(t);q.stop(t+.22)}
    for(const[f,q,v]of[[950,3,1],[2100,4,.55],[3300,5,.22]]){const b=AC.createBiquadFilter(),w=AC.createGain();b.type='bandpass';b.frequency.setValueAtTime(f*.75,t);b.frequency.exponentialRampToValueAtTime(f*1.15,t+.05);b.frequency.exponentialRampToValueAtTime(f*.7,t+.17);b.Q.value=q;w.gain.value=v;sh.connect(b);b.connect(w);w.connect(g)}
    env(g,t,.012,.85*vol,.17);g.connect(bus().vf);hiss(t,'bandpass',1500,1.2,.22,.006,.10)},
  step(v,fr){const t=AC.currentTime;hiss(t,'lowpass',fr?900:760,.8,.10+.040*v,.004,.05);hiss(t,'bandpass',3600+Math.random()*900,.7,.024+.012*v,.008,.07)},
  jump(){hiss(AC.currentTime,'bandpass',500,1,.12,.03,.18,1500)},land(){hiss(AC.currentTime,'lowpass',260,.8,.42,.004,.12)},
  bone(g){const t=AC.currentTime;(g?[784,988,1319,1568]:[880,1319]).forEach((f,i)=>tone(t+i*.065,'triangle',f,.24,.006,.22))},
  throw(){hiss(AC.currentTime,'bandpass',700,1.4,.18,.04,.22,2200)},bounce(v){tone(AC.currentTime,'sine',260,.05*Math.min(4,v),.004,.09,130)},grab(){hiss(AC.currentTime,'bandpass',900,2,.2,.004,.06)},
  pet(){const t=AC.currentTime;tone(t,'sine',520+Math.random()*120,.055,.05,.26,380)},tick(){tone(AC.currentTime,'square',1050,.05,.003,.05)},
  end(){const t=AC.currentTime;[523,659,784,1047].forEach((f,i)=>tone(t+i*.12,'triangle',f,.22,.01,.32))},
  pee(){const t=AC.currentTime,s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain(),l=AC.createOscillator(),lg=AC.createGain();s.buffer=NOISE;s.loop=true;b.type='bandpass';b.frequency.value=2300;b.Q.value=1.1;l.frequency.value=13;lg.gain.value=.025;l.connect(lg);lg.connect(g.gain);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.075,t+.25);g.gain.setValueAtTime(.075,t+1.6);g.gain.linearRampToValueAtTime(.0001,t+2.2);s.connect(b);b.connect(g);g.connect(bus().vf);s.start(t);l.start(t);s.stop(t+2.25);l.stop(t+2.25);SFX.p=()=>{const n=AC.currentTime;g.gain.cancelScheduledValues(n);g.gain.setTargetAtTime(0,n,.03);lg.gain.value=0;s.stop(n+.15);l.stop(n+.15)}},
  plop(n){const t=AC.currentTime;tone(t,'sine',330-n*30,.2,.008,.12,120);hiss(t+.03,'lowpass',500,.8,.12,.004,.07)},clean(){const t=AC.currentTime;hiss(t,'highpass',2600,.7,.10,.05,.22);[1047,1319,1568].forEach((f,i)=>tone(t+.12+i*.06,'triangle',f,.17,.006,.2))},
  bird(){const t=AC.currentTime,f=2500+Math.random()*1300,n=2+Math.floor(Math.random()*3);for(let i=0;i<n;i++)tone(t+i*.13,'sine',f*(1+Math.random()*.1),.022,.015,.08,f*1.25)}};
const sfx=(n,...a)=>{if(AC&&AC.state==='running'&&!muted&&!document.hidden)try{SFX[n](...a)}catch(e){}};
const hush=()=>{cutS();const p=SFX.p;SFX.p=null;if(p)try{p()}catch(e){}};
const setMute=m=>{muted=m;store.set('mute',m);if(AC)OUT.gain.value=m?0:.9;$('mute').setAttribute('aria-pressed',m);$('mute').setAttribute('aria-label',m?'소리 켜기':'소리 끄기')};
onBark=n=>{if(!guest)sfx('bark',n);else friendBark(n)};
onStep=(L,v)=>{if(guest)return;if(L&&D.big>1.5)giantStep(L);if(v==='bark_'){sfx('claw');const a=D.yaw;for(let i=0;i<2;i++)spawn('grass',D.x+Math.sin(a)*.3+rr(.4),D.gy+1+rr(.8),D.z+Math.cos(a)*.3+rr(.4),-Math.sin(a)*.8+rr(.6),.3,-Math.cos(a)*.8+rr(.6),.5,.16);return}if(v==='grab'){sfx('land');return}if(v==='perch'){sfx('land');say('나무 위에 올라왔어요!');D.happy=4;for(let i=0;i<9;i++)spawn('grass',D.x+rr(1.6),D.gy+2.5+rr(1),D.z+rr(1.6),rr(.6),-.4,rr(.6),1.5,.22);return}if(v==='jump')sfx('jump');else if(v==='land'){sfx('land');puff(D.x,D.z,6,.9)}else if(D.wet){sfx('splash',v);for(let i=0;i<(v>3?4:2);i++)spawn('water',L.p.x+rr(.2),.12,L.p.z+rr(.2),rr(1.2)+Math.sin(D.yaw)*v*.2,1.2+Math.random()*(1+v*.25),rr(1.2)+Math.cos(D.yaw)*v*.2,.5,.13+Math.random()*.1)}else{sfx('step',v,L.fr);if(v>4.6&&!L.fr)puff(L.p.x,L.p.z,1,.6)}};

/* ========== 10. 하트·먼지 ========== */
const FX=[],fxT={water:canvasTex(32,32,x=>{const g=x.createRadialGradient(13,12,2,16,16,14);g.addColorStop(0,'#fff');g.addColorStop(.5,'#c9ecf5');g.addColorStop(1,'#7fc4dc');x.fillStyle=g;x.beginPath();x.arc(16,16,13,0,7);x.fill()}),petal:canvasTex(32,32,x=>{x.fillStyle='#ffc4d4';x.beginPath();x.ellipse(16,16,8,13,.5,0,7);x.fill()}),heart:canvasTex(64,64,x=>{x.fillStyle='#f2647c';x.beginPath();x.moveTo(32,56);x.bezierCurveTo(-8,28,8,2,32,18);x.bezierCurveTo(56,2,72,28,32,56);x.fill()}),dust:canvasTex(64,64,x=>{const g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(236,224,190,.8)');g.addColorStop(1,'rgba(236,224,190,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}),fire:canvasTex(64,64,x=>{const g=x.createRadialGradient(32,40,2,32,36,27);g.addColorStop(0,'rgba(255,240,170,1)');g.addColorStop(.35,'rgba(255,160,40,.95)');g.addColorStop(1,'rgba(240,60,10,0)');x.fillStyle=g;x.beginPath();x.moveTo(32,2);x.quadraticCurveTo(62,34,50,54);x.quadraticCurveTo(32,70,14,54);x.quadraticCurveTo(2,34,32,2);x.fill()}),drop:canvasTex(32,32,x=>{x.fillStyle='#ffe566';x.beginPath();x.arc(16,16,13,0,7);x.fill()}),grass:canvasTex(32,32,x=>{x.fillStyle='#6fa03a';x.beginPath();x.moveTo(4,28);x.quadraticCurveTo(10,6,28,3);x.quadraticCurveTo(18,16,8,30);x.fill()}),star:canvasTex(64,64,x=>{x.translate(32,32);x.fillStyle='#ffd34d';x.beginPath();for(let i=0;i<8;i++){const r=i%2?8:29;x.lineTo(Math.cos(i*.785)*r,Math.sin(i*.785)*r)}x.fill()})};
for(let i=0;i<30;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthWrite:false}));s.visible=false;SC.add(s);FX.push({s,t:9,l:1,v:V(0,0,0),z:.3})}
let fxI=0;const spawn=(k,x,y,z,vx,vy,vz,l,sz)=>{const f=FX[fxI++%FX.length];if(!f.s.material.map)f.s.material.needsUpdate=true;f.s.material.map=fxT[k];f.s.position.set(x,y,z);f.v.set(vx,vy,vz);f.t=0;f.l=l;f.z=sz;f.k=k;f.s.visible=true};
const rr=a=>(Math.random()-.5)*2*a,puff=(x,z,n,s)=>{for(let i=0;i<n;i++)spawn('dust',x+rr(.3),.12,z+rr(.3),rr(.8),.5+Math.random()*.5,rr(.8),.5,s)};
const fxStep=dt=>{for(const f of FX)if(f.s.visible){f.t+=dt;const k=f.t/f.l;if(k>=1){f.s.visible=false;continue}f.s.position.addScaledVector(f.v,dt);if(f.k==='heart')f.s.position.x+=Math.sin(f.t*6)*dt*.3;f.s.scale.setScalar(f.z*(f.k==='dust'?.5+k:Math.min(1,k*6)));f.s.material.opacity=f.k==='dust'?.55*(1-k):1-k*k}};

/* ========== 11. 뼈다귀와 공 ========== */
const boneG=(()=>{const L=[],c=new THREE.CapsuleGeometry(.105,.46,4,10);c.rotateZ(Math.PI/2);L.push([c]);for(const x of[-.27,.27])for(const y of[-.095,.095]){const s=new THREE.SphereGeometry(.135,12,10);s.translate(x,y,0);L.push([s])}return merge(L)})();
const ringT=canvasTex(128,128,x=>{const g=x.createRadialGradient(64,64,20,64,64,62);g.addColorStop(0,'rgba(255,244,190,.0)');g.addColorStop(.72,'rgba(255,244,190,.85)');g.addColorStop(1,'rgba(255,244,190,0)');x.fillStyle=g;x.fillRect(0,0,128,128)});
const BONE=Array.from({length:12},(_,i)=>{const g=new THREE.Group(),m=new THREE.Mesh(boneG,new THREE.MeshStandardMaterial({color:'#fff6e2',roughness:.5,emissive:'#5a4a2c',emissiveIntensity:.5})),r=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.7),new THREE.MeshBasicMaterial({map:ringT,transparent:true,depthWrite:false}));r.rotation.x=-Math.PI/2;r.position.y=.05;m.scale.setScalar(1.5);g.add(m,r);g.visible=false;SC.add(g);return{g,m,on:false,t:0,gold:false,i}});
function placeBone(b,near){
  let x,z,k=0;do{const a=Math.random()*6.283,r=near?4+Math.random()*8:Math.sqrt(Math.random())*(FIELD-3.5);x=(near?D.x:0)+Math.cos(a)*r;z=(near?D.z:0)+Math.sin(a)*r;k++}
  while(k<40&&(Math.hypot(x,z)>FIELD-3||Math.hypot(x-D.x,z-D.z)<3||HIT.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+1.2)||BONE.some(o=>o!==b&&o.on&&Math.hypot(o.g.position.x-x,o.g.position.z-z)<3)));
  b.gold=Math.random()<.14;b.m.material.color.set(b.gold?'#ffc93c':'#fff6e2');b.m.material.emissive.set(b.gold?'#8a5a00':'#5a4a2c');b.on=b.g.visible=true;b.t=0;b.g.position.set(x,0,z)}
const ball=(()=>{const t=canvasTex(128,64,(x,w,h)=>{x.fillStyle='#d8ea3f';x.fillRect(0,0,w,h);x.strokeStyle='#fbfff0';x.lineWidth=5;x.beginPath();for(let i=0;i<=w;i+=2)x.lineTo(i,h/2+Math.sin(i/w*12.566)*h*.26);x.stroke()});
  const m=new THREE.Mesh(new THREE.SphereGeometry(.15,20,14),new THREE.MeshStandardMaterial({map:t,roughness:.85}));m.castShadow=true;m.visible=false;SC.add(m);return{m,v:V(0,0,0),state:'none',held:false,home:V(0,0,0),t:0}})();
function throwBall(){
  if(D.busy||D.hop||(D.climb&&D.climb.ph!=='perch'))return;
  if(ball.state!=='none'&&ball.state!=='rest')return;
  CAM.getWorldDirection(va);va.y=0;va.normalize();vb.set(D.x,0,D.z);let d=9+Math.random()*4;
  const bf=FENCES[D.reg],okB=()=>{const x=D.x+va.x*d,z=D.z+va.z*d;return bf?Math.hypot(x-bf.x,z-bf.z)<bf.R-3.6:Math.hypot(x,z)<OUTR-2&&FENCES.every(q=>Math.hypot(x-q.x,z-q.z)>q.R+1.5)};while(d>3&&!okB())d-=.5;ball.reg=D.reg;
  if(d<=3){if(bf)va.set(bf.x-D.x,0,bf.z-D.z).normalize();else for(let i=1;i<9;i++){d=8;va.applyAxisAngle(Y1,.785);if(okB())break}d=bf?Math.min(11,bf.R*.8):8}
  ball.home.set(D.x,0,D.z);ball.m.position.set(D.x-va.x*1.6,3.2+D.gy,D.z-va.z*1.6);const T=.95;ball.v.set(va.x*(d*.80)/T,20*T/2-2.6/T,va.z*(d*.80)/T);ball.state='fly';ball.held=false;ball.t=0;ball.m.visible=true;D.wantSit=false;sfx('throw');
}
function ballStep(dt){
  const p=ball.m.position;ball.t+=dt;
  if(ball.held){va.set(0,HC[1]+MY-.045,HC[2]+.46).sub(vb.set(...BONES.head.a));B.head.localToWorld(va);p.copy(va);return}
  if(ball.state==='fly'||ball.state==='rest'){
    ball.v.y-=20*dt;p.addScaledVector(ball.v,dt);
    if(p.y<.15){p.y=.15;if(ball.v.y<-1.2)sfx('bounce',-ball.v.y*.4);ball.v.y=ball.v.y<-1.2?-ball.v.y*.52:0;ball.v.x*=1-(ball.v.y?.18:1.6*dt);ball.v.z*=1-(ball.v.y?.18:1.6*dt)}
    const bnc=(cx,cz,l,lo)=>{const x=p.x-cx,z=p.z-cz,r=Math.hypot(x,z)||1,nx=x/r,nz=z/r,q=ball.v.x*nx+ball.v.z*nz;if(r>l||r<lo){if(r>l?q>0:q<0){ball.v.x-=1.5*q*nx;ball.v.z-=1.5*q*nz}const k=r>l?l:lo;p.x=cx+nx*k;p.z=cz+nz*k}},bf=FENCES[ball.reg];
    if(bf)bnc(bf.x,bf.z,bf.R-1.2,0);else{bnc(0,0,OUTR-1,0);for(const q of FENCES)bnc(q.x,q.z,999,q.R+.7)}
    for(const h of HIT){const dx=p.x-h.x,dz=p.z-h.z,q=Math.hypot(dx,dz);if(q<h.r+.2){const nx=dx/q,nz=dz/q,w=ball.v.x*nx+ball.v.z*nz;if(w<0){ball.v.x-=1.6*w*nx;ball.v.z-=1.6*w*nz}p.x=h.x+nx*(h.r+.2);p.z=h.z+nz*(h.r+.2)}}
    ball.m.rotation.x+=ball.v.z*dt*4;ball.m.rotation.z-=ball.v.x*dt*4;
  }
}
function fetchAI(){                                         // 공 쫓기 -> 물기 -> 돌아오기 -> 내려놓기
  if(ball.state==='none'||ball.state==='rest'||D.hop)return null;if(!ball.held&&ball.reg!==D.reg){ball.state='rest';return null}
  const p=ball.m.position;
  if(!ball.held){
    if(ball.t>9){ball.state='rest';return null}
    if(ball.t<.22)return{x:0,z:0,m:0};
    const nx=D.x+Math.sin(D.yaw)*1.15,nz=D.z+Math.cos(D.yaw)*1.15,q=Math.hypot(p.x-nx,p.z-nz),d=Math.hypot(p.x-D.x,p.z-D.z);
    if(p.y<1.3&&(q<.55||d<.8)){ball.held=true;ball.state='back';sfx('grab');D.happy=2;return{x:0,z:0,m:0}}
    return{x:p.x+ball.v.x*.15-D.x,z:p.z+ball.v.z*.15-D.z,m:d>4?1:d>2?.68:.45};
  }
  const hx=ball.home.x-D.x,hz=ball.home.z-D.z,d=Math.hypot(hx,hz);
  if(d<.9&&!D.air){ball.held=false;ball.state='rest';ball.v.set(Math.sin(D.yaw)*1.2,1,Math.cos(D.yaw)*1.2);D.happy=4;D.wantSit=true;for(let i=0;i<3;i++)heart();return{x:0,z:0,m:0}}
  return{x:hx,z:hz,m:d>4?.98:.6};
}
const heart=()=>spawn('heart',D.x+Math.sin(D.yaw)*.9+rr(.5),D.y+D.gy+2.7+rr(.2),D.z+Math.cos(D.yaw)*.9+rr(.5),0,.9,0,1.3,.42);

/* ========== 11-2. 쉬와 응가 ========== */
const STREAM=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshStandardMaterial({color:'#ffe566',roughness:.15,transparent:true,opacity:.85,emissive:'#8a7000',emissiveIntensity:.35}),34);STREAM.frustumCulled=false;STREAM.visible=false;SC.add(STREAM);
const puT=canvasTex(128,128,x=>{for(let i=0;i<26;i++){const a=i*2.4,r=i<8?i*3:20+(i*7)%14,s=17+(i*5)%9,g=x.createRadialGradient(64+Math.cos(a)*r,64+Math.sin(a)*r,0,64+Math.cos(a)*r,64+Math.sin(a)*r,s);g.addColorStop(0,'rgba(232,200,70,.26)');g.addColorStop(.7,'rgba(232,200,70,.17)');g.addColorStop(1,'rgba(240,206,60,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}});
const POOL=Array.from({length:5},(_,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.7),new THREE.MeshBasicMaterial({map:puT,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.visible=false;SC.add(m);return{m,t:0,i}});
const pooG=(()=>{const L=[];[[.215,.10,.085],[.145,.082,.235],[.082,.066,.365]].forEach(([r,q,y],i)=>{const g=new THREE.TorusGeometry(r,q,10,22);g.rotateX(Math.PI/2+(i%2?.09:-.09));g.translate(0,y,0);const s=new THREE.SphereGeometry(r,14,8);s.scale(1,.42,1);s.translate(0,y,0);L.push([g],[s])});const c=new THREE.ConeGeometry(.075,.17,12);c.rotateZ(-.25);c.translate(.015,.495,0);L.push([c]);return merge(L)})();
const POOS=Array.from({length:6},()=>{const g=new THREE.Mesh(pooG,new THREE.MeshStandardMaterial({color:'#8a5a2e',roughness:.42}));g.castShadow=true;g.visible=false;SC.add(g);return{g,k:0,to:0,on:false,gone:0}});
let poolI=0,pooI=0,curPoo=null,curPool=null,peeOn=false,tipped=false;
const o3=new THREE.Object3D();
onPotty=(k,e)=>{
  if(k==='pee'){if(e==='start')say('쉬이~');else if(e===1){peeOn=true;curPool=POOL[poolI++%POOL.length];curPool.t=0;curPool.m.visible=true;curPool.m.scale.setScalar(.01);curPool.m.material.opacity=1;sfx('pee')}else{peeOn=false;if(e==='stop')hush();if(e==='end')say('시원해요!')}}
  else if(e==='start'){say('끄응...');curPoo=null}
  else if(typeof e==='number'){if(!curPoo){curPoo=POOS[pooI++%POOS.length];const g=curPoo.g,d=1.24;g.position.set(D.x-Math.sin(D.yaw)*d,0,D.z-Math.cos(D.yaw)*d);for(const h of HIT){const x=g.position.x-h.x,z=g.position.z-h.z,q=Math.hypot(x,z)||1;if(q<h.r+.4){g.position.x=h.x+x/q*(h.r+.4);g.position.z=h.z+z/q*(h.r+.4)}}g.rotation.y=Math.random()*6;curPoo.on=g.visible=true;curPoo.k=.05;curPoo.gone=0}curPoo.to=[0,.42,.60,.76][e];sfx('plop',e)}
  else if(e==='end'){say(tipped?'개운해요!':'응가를 눌러서 치워 주세요');tipped=true}
};
function pottyFx(dt){
  STREAM.visible=peeOn;
  if(peeOn){                                                // 옆으로 포물선
    B.waist.localToWorld(va.set(D.ps*.05,-.40,-.10));const c=Math.cos(D.yaw),s=Math.sin(D.yaw),f=Math.min(1,(D.bt-.75)*3)*Math.min(1,Math.max(0,(PEE-.15-D.bt)*2.6)),ox=D.ps*1.9*f,oz=.25*f,vx=ox*c+oz*s,vz=-ox*s+oz*c,vy=.7*f,T=(vy+Math.sqrt(vy*vy+22*Math.max(.05,va.y)))/11;
    for(let i=0;i<34;i++){const q=((i+T0*52)%34)/34*T,w=Math.sin(i*5.3+T0*9)*.012;o3.position.set(va.x+vx*q+w,Math.max(.01,va.y+vy*q-5.5*q*q),va.z+vz*q+w);const r=(.017+.012*((i*7)%5)/5)*(f>.05?1:0);o3.scale.set(r,r*2.1,r);o3.updateMatrix();STREAM.setMatrixAt(i,o3.matrix)}STREAM.instanceMatrix.needsUpdate=true;
    const p=curPool;p.m.position.set(va.x+vx*T,.022+p.i*.002,va.z+vz*T);if(Math.random()<dt*9)spawn('drop',va.x+vx*T,.1,va.z+vz*T,rr(.7),1.1,rr(.7),.35,.07);
    if(D.busy!=='pee')peeOn=false}
  for(const p of POOL)if(p.m.visible){p.t+=dt;if(p===curPool&&peeOn)p.m.scale.setScalar(Math.min(1,.2+p.t*.42));if(p.t>22){p.m.material.opacity=1-(p.t-22)/6;if(p.t>28)p.m.visible=false}}
  for(const p of POOS)if(p.on){p.k+=(p.to-p.k)*damp(12,dt);if(p.gone){p.gone+=dt*2.6;p.g.position.y=p.gone*1.6;p.k=Math.max(0,1-p.gone);if(p.gone>=1){p.on=p.g.visible=false;p.g.position.y=0}}p.g.scale.set(p.k,p.k*(1+.05*Math.sin(T0*3)),p.k)}
  if(D.kick>0&&Math.random()<dt*34){const s=1.2+Math.random();spawn('grass',D.x-Math.sin(D.yaw)*.9+rr(.3),.12,D.z-Math.cos(D.yaw)*.9+rr(.3),-Math.sin(D.yaw)*s+rr(.7),1.5+Math.random()*1.5,-Math.cos(D.yaw)*s+rr(.7),.6,.17)}
}
const cleanPoo=()=>{for(const p of POOS)if(p.on&&!p.gone&&p!==(D.busy==='poo'?curPoo:0)){sph.center.copy(p.g.position);sph.center.y=.25;sph.radius=.62;if(ray.ray.intersectsSphere(sph)){p.gone=.01;sfx('clean');say('깨끗하게 치웠어요!');for(let i=0;i<7;i++)spawn('star',p.g.position.x+rr(.4),.4+rr(.3),p.g.position.z+rr(.4),rr(1.2),1+Math.random(),rr(1.2),.6,.24);D.happy=Math.max(D.happy,2);return true}}};
const pottyReset=()=>{hush();D.busy=null;D.kick=0;peeOn=false;for(const p of POOL)p.m.visible=false;for(const p of POOS)p.on=p.g.visible=false};

/* ========== 12. 조작: 조이스틱, 버튼, 쓰다듬기, 화면 돌리기, 키보드 ========== */
const JOY={x:0,y:0,id:null},KEY={},cam={yaw:.55,pit:.20,d:7,ty:1.35,free:0,mode:'title',dist:9,shake:0,up:0,off:.45,x:0,z:0,zoom:1};
{
  const z=$('joy'),k=$('knob'),R_=()=>z.offsetWidth*.36;
  const mv=e=>{const b=z.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2,l=Math.hypot(dx,dy),r=R_(),q=Math.min(1,r/Math.max(l,1));JOY.x=dx*q/r;JOY.y=dy*q/r;k.style.transform=`translate(${dx*q}px,${dy*q}px)`;z.classList.toggle('run',Math.hypot(JOY.x,JOY.y)>.86)};
  z.addEventListener('pointerdown',e=>{e.preventDefault();audio();JOY.id=e.pointerId;z.setPointerCapture(e.pointerId);mv(e)});
  z.addEventListener('pointermove',e=>{if(e.pointerId===JOY.id)mv(e)});
  const up=e=>{if(e.pointerId!==JOY.id)return;JOY.id=null;JOY.x=JOY.y=0;k.style.transform='';z.classList.remove('run')};for(const n of['pointerup','pointercancel','lostpointercapture'])z.addEventListener(n,up);
}
const joyOff=()=>{JOY.id=null;JOY.x=JOY.y=0;$('knob').style.transform='';$('joy').classList.remove('run')};
const ACT={jump(){if(!walkJump())jump()},sit(){sitDown()},bark(){bark()},ball(){throwBall()},shake(){if(D.shake>1.7)D.shake=0},pee(){if(D.climb)say('내려가서 해요');else if(D.wet)say('물 밖에서 해요');else potty('pee')},poo(){if(D.climb)say('내려가서 해요');else if(D.wet)say('물 밖에서 해요');else potty('poo')}};
for(const b of document.querySelectorAll('[data-a]'))b.addEventListener('pointerdown',e=>{e.preventDefault();audio();ACT[b.dataset.a]();b.classList.add('on');setTimeout(()=>b.classList.remove('on'),130)});
for(const b of document.querySelectorAll('[data-a]'))b.addEventListener('click',e=>{if(e.detail===0)ACT[b.dataset.a]()});
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey)return;const k=e.code;KEY[k]=1;audio();if(state!=='play')return;if(k==='Escape'){if(!$('bagP').hidden)closeBag();else pause(!paused);return}if(paused)return;if(rpgOn){rpgKey(k,e);return}if(k==='Space'){e.preventDefault();ACT.jump()}if(k==='KeyC')ACT.sit();if(k==='KeyF')ACT.bark();if(k==='KeyE')ACT.ball();if(k==='KeyR')ACT.shake();if(k==='KeyQ')ACT.pee();if(k==='KeyZ')ACT.poo();if(mode==='free'){if(k==='KeyX')pillGo();if(k==='KeyN'){e.preventDefault();$('snsB').click()}}});
addEventListener('keyup',e=>{KEY[e.code]=0});addEventListener('blur',()=>{for(const k in KEY)KEY[k]=0});
const pts=new Map(),ray=new THREE.Raycaster(),sph=new THREE.Sphere(),nd=new THREE.Vector2();let pin=0,petStroke=0;
const PETB=[['head',.62,0,.16,.10],['chest',.52,0,0,.25],['waist',.46,0,0,.1],['pelvis',.52,0,-.02,-.1],['tail2',.30,0,.1,0]];
function touchDog(e){nd.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(nd,CAM);let best=null,bd=1e9;for(const[n,r,x,y,z]of PETB){sph.center.copy(B[n].localToWorld(va.set(x,y,z)));sph.radius=r;const h=ray.ray.intersectSphere(sph,vb);if(h){const d=h.distanceTo(CAM.position);if(d<bd){bd=d;best=h.clone()}}}return best}
cv.addEventListener('pointerdown',e=>{audio();cv.setPointerCapture(e.pointerId);const h=pts.size===0&&!rpgOn&&touchDog(e);if(!h&&pts.size===0&&!snsTap(e))cleanPoo();pts.set(e.pointerId,{x:e.clientX,y:e.clientY,pet:!!h});if(h){petAt(h,.35);petStroke=0}pin=0});
cv.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;o.x=e.clientX;o.y=e.clientY;
  if(o.pet){const h=touchDog(e);if(h){petStroke+=Math.hypot(dx,dy);petAt(h,.9)}return}
  if(pts.size===1){cam.yaw-=dx*.0075;cam.pit=cl(cam.pit+dy*.005,-.06,1.05);cam.free=2.2}
  else{const[p,q]=[...pts.values()],d=Math.hypot(p.x-q.x,p.y-q.y);if(pin)cam.zoom=cl(cam.zoom*pin/d,.45,1.6);pin=d}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{pts.delete(e.pointerId);pin=0});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.zoom=cl(cam.zoom*(1+e.deltaY*.001),.45,1.6)},{passive:false});
let heartAt=0,touchW=0;const petAt=(h,s)=>{D.petV=Math.max(D.petV,s);furU.uTouch.value.set(h.x,h.y,h.z,0);touchW=1;if(petStroke>60&&T0>heartAt){heartAt=T0+.55;heart();sfx('pet')}};
document.addEventListener('contextmenu',e=>{if(!e.target.closest||!e.target.closest('input,textarea'))e.preventDefault()});

/* ========== 13. 게임 진행 ========== */
let sayT=-9,state='title',mode='free',score=0,left=60,count=0,best=store.get('best',0),T0=0,paused=false,lastSec=0;
const show=(id,v)=>{$(id).hidden=!v},say=(s,big)=>{sayT=T0;const e=$('pop');e.textContent=s;e.className='';void e.offsetWidth;e.className=big?'big go':s.length>9?'long go':'go'};
function hud(){$('score').textContent=score;$('time').textContent=Math.max(0,Math.ceil(left));$('pill').classList.toggle('hurry',mode==='time'&&left<10&&state==='play')}
function start(m){
  $('play').classList.toggle('fr',m==='free');document.body.classList.toggle('fr',m==='free');audio();mode=m;state='play';paused=false;score=0;left=60;Object.assign(D,ZERO(),{wantSit:false,petV:0,happy:0});for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}
  pottyReset();ball.state='none';ball.held=false;ball.m.visible=false;cam.mode='follow';cam.free=0;cam.yaw=D.yaw+Math.PI;cam.pit=.26;cam.zoom=1;
  BONE.forEach((b,i)=>{b.on=b.g.visible=false;if(m==='time')placeBone(b,i<7)});count=m==='time'?3.2:0;lastSec=4;
  for(const i of['title','over','menu'])show(i,false);for(const i of['play','pill'])show(i,true);show('pill',m==='time');$('play').classList.toggle('tm',m==='time');if(m==='time')setTimeout(()=>{if(mode==='time'&&state==='play')say('60초 동안 뼈다귀를 모아요')},300);hud();if(m==='free'){friendsReset();const n=store.get('tip',0);say(n%2?'친구들이 기다리고 있어요':'나무나 울타리 앞에서 점프!');store.set('tip',n+1)}
}
function finish(){hush();D.busy=null;peeOn=false;D.watch=cp;ball.state='none';ball.held=false;ball.m.visible=false;joyOff();state='over';sfx('end');const rec=score>best,SNS_0=!best;if(rec){best=score;store.set('best',best)}D.wantSit=true;D.happy=6;cam.mode='face';cam.off=[.45,-.45,.9,-.9,1.4,-1.4].find(o=>clear(D.x,D.z,Math.sin(D.yaw+o),Math.cos(D.yaw+o),8)>=8)??.45;BONE.forEach(b=>{b.on=b.g.visible=false});
  $('overN').textContent=score;$('overB').textContent=rec&&score>0?(SNS_0?'첫 기록이에요!':'최고 기록이에요!'):`최고 기록 ${best}개`;show('play',false);show('pill',false);setTimeout(()=>{if(state==='over')show('over',true)},700)}
/* ---------- 새 버전 자동 적용: 켜 둔 채로도 확인하고, 놀이 중이면 처음 화면에 왔을 때 바꿈 ---------- */
let upV=null,upAt=0,upSaid=false;
function upCheck(){if(!window.BAOV||document.hidden||Date.now()-upAt<20000)return;upAt=Date.now();fetch('version.json?t='+upAt,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.v&&j.v!==window.BAOV){upV=j.v;upApply()}}).catch(()=>{})}
function upApply(){if(!upV||SNS.open)return;if(state!=='title'){if(!upSaid&&state==='play'&&!paused){upSaid=true;say('새 버전이 나왔어요')}return}
  let k=['',0,0];try{k=JSON.parse(sessionStorage.getItem('bao.up'))||k}catch(e){}if(k[0]!==upV)k=[upV,0,0];if(k[1]>=3||Date.now()-k[2]<60000)return;try{sessionStorage.setItem('bao.up',JSON.stringify([upV,k[1]+1,Date.now()]))}catch(e){return}   // 같은 버전은 세 번까지만(무한 새로고침 방지)
  $('load').hidden=false;$('load').classList.remove('off');$('load').textContent='새 버전으로 바꾸는 중이에요';setTimeout(()=>location.reload(),250)}
if(window.BAOV){setTimeout(upCheck,4000);setInterval(upCheck,120000);addEventListener('visibilitychange',upCheck);addEventListener('online',upCheck)}
function home(){$('play').classList.remove('fr');document.body.classList.remove('fr');setTimeout(upApply,300);hopSay=false;if(rpgOn)rpgLeave();pottyReset();joyOff();state='title';paused=false;cam.mode='title';cam.yaw=.55;cam.pit=.10;cam.zoom=1;camInit=true;Object.assign(D,ZERO(),{watch:null,wantSit:true});for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}ball.state='none';ball.held=false;ball.m.visible=false;BONE.forEach(b=>{b.on=b.g.visible=false});for(const i of['over','menu','play','pill','rpg','bagP'])show(i,false);show('title',true);advText();$('bestT').textContent=best?`뼈다귀 최고 기록 ${best}개`:'';$('bestT').hidden=!best}
function pause(v){if(SNS.open)return;if(state!=='play'||(rpgOn&&!$('res').hidden))return;if(v&&!$('bagP').hidden)closeBag();paused=v;joyOff();if(v)hush();show('menu',v)}
$('bTime').onclick=$('again').onclick=()=>start('time');$('bFree').onclick=()=>start('free');$('toHome').onclick=$('toHome2').onclick=home;$('pauseB').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('mute').onclick=()=>{audio();setMute(!muted)};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(rpgOn)save();if(state==='play')pause(true);if(AC)AC.suspend()}else if(AC)AC.resume()});
function gameStep(dt){
  if(state!=='play')return;
  if(mode==='time'){
    if(count>0){count-=dt;const s=Math.ceil(count);if(s!==lastSec){lastSec=s;if(s>0&&s<4){say(s,true);sfx('tick')}else if(s<=0){say('시작!',true);sfx('bone',true)}}}
    else{left-=dt;const s=Math.ceil(left);if(s!==lastSec){lastSec=s;if(s<=5&&s>0)sfx('tick')}hud();if(left<=0){finish();return}}
  }
  const hx=D.x+Math.sin(D.yaw)*.8,hz=D.z+Math.cos(D.yaw)*.8;let near=null,nd_=7;
  for(const b of BONE){if(!b.on)continue;b.t+=dt;const s=Math.min(1,b.t*3);b.g.scale.setScalar(s*(2-s));b.m.position.y=.75+.13*Math.sin(b.t*2.6+b.i);b.m.rotation.y=b.t*1.9+b.i;
    const p=b.g.position,d=Math.min(Math.hypot(p.x-hx,p.z-hz),Math.hypot(p.x-D.x,p.z-D.z));if(d<nd_){nd_=d;near=b}
    if(d<1.05&&count<=0&&D.y<1.6){b.on=b.g.visible=false;const n=b.gold?3:1;score+=n;D.happy=Math.max(D.happy,1.2);sfx('bone',b.gold);say(b.gold?'황금 뼈다귀 +3':'+1');for(let i=0;i<(b.gold?8:4);i++)spawn('star',p.x+rr(.4),.8+rr(.3),p.z+rr(.4),rr(1.6),1.2+Math.random()*1.4,rr(1.6),.6,.26);hud();setTimeout(()=>{if(state==='play'&&mode==='time')placeBone(b,Math.random()<.5)},500)}}
  if(!rpgOn)D.watch=D.busy&&D.bt>.5?(SNS.eye||cp):ball.state==='fly'?ball.m.position:near&&D.v<4?near.g.position:null;
}
function input(){
  let x=JOY.x,y=JOY.y,m=Math.hypot(x,y);const kx=(KEY.KeyD||KEY.ArrowRight?1:0)-(KEY.KeyA||KEY.ArrowLeft?1:0),ky=(KEY.KeyS||KEY.ArrowDown?1:0)-(KEY.KeyW||KEY.ArrowUp?1:0);
  if(kx||ky){const l=Math.hypot(kx,ky);x=kx/l;y=ky/l;m=KEY.ShiftLeft||KEY.ShiftRight?.6:1}
  if(state!=='play'||count>0||SNS.sniff>0)return{x:0,z:0,m:0};
  if(D.busy){if(m>.35)pottyStop();else return{x:0,z:0,m:0}}
  if(rpgOn){const a=cam.yaw+Math.PI,s=Math.sin(a),c=Math.cos(a);return rpgInput({x:-y*s-x*c,z:-y*c+x*s,m:m<.1?0:Math.min(1,m),user:true})}
  if(m<.10){const a=fetchAI();return a||{x:0,z:0,m:0}}
  const a=cam.yaw+Math.PI,s=Math.sin(a),c=Math.cos(a);return{x:-y*s-x*c,z:-y*c+x*s,m:Math.min(1,m),user:true};
}

/* ========== 14. 카메라: 뒤에서 부드럽게 ========== */
const cp=V(0,2,9),ct=V(0,1.3,0);let camInit=true;
// 나무 기둥이 바오를 가리면 카메라를 그 앞까지만 뒤로
const clear=(x,z,sx,sz,d)=>{let m=d;for(const h of HIT){if(h.b)continue;const dx=h.x-x,dz=h.z-z,t=dx*sx+dz*sz;if(t<=0)continue;const q=Math.abs(dx*sz-dz*sx),w=Math.max(1.75,h.r+.25);if(q<w){const e=t-Math.sqrt(w*w-q*q);if(e<m)m=e}}return m};
// 속도감: 진짜 모션 블러는 화면을 한 번 더 그려야 해서 폰에 무거움 → 빠를 때 시야를 넓히고 가장자리에 바람 줄기만 그림(조각 22개)
let FOV0=40;const WIND=(()=>{const g=new THREE.InstancedBufferGeometry(),a=new Float32Array(66);g.setAttribute('position',new THREE.Float32BufferAttribute([-1,1,0,1,1,0,0,0,0],3));for(let i=0;i<22;i++){a[3*i]=(i+.7*Math.random())/22*6.283;a[3*i+1]=Math.random();a[3*i+2]=.6+Math.random()*.8}g.setAttribute('aW',new THREE.InstancedBufferAttribute(a,3));g.instanceCount=22;
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,uniforms:{uK:{value:0},uT:GR.uT},vertexShader:'attribute vec3 aW;uniform float uK,uT;varying float vA;void main(){float f=fract(aW.y+uT*3.1*aW.z),r0=mix(1.22,.74,uK)+f*.35,a=aW.x+floor(aW.y+uT*3.1*aW.z)*1.7;vec2 d=vec2(cos(a),sin(a)),s=vec2(-d.y,d.x);vA=position.y*uK*(1.-f);gl_Position=vec4(d*mix(r0,1.75,position.y)+s*position.x*.014*aW.z*position.y,0.,1.);}',fragmentShader:'varying float vA;void main(){gl_FragColor=vec4(1.,1.,1.,vA*.55);}'}));
  m.frustumCulled=false;m.renderOrder=999;m.visible=false;SC.add(m);return m})(),SPD={x:0,z:0,v:0,k:0,calm:!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)};
function spdStep(dt){const v=Math.hypot(D.x-SPD.x,D.z-SPD.z)/Math.max(dt,.004);SPD.x=D.x;SPD.z=D.z;if(v>40||state!=='play'||SPD.calm)SPD.v=0;else SPD.v+=(v-SPD.v)*damp(v>SPD.v?12:6,dt);
  const k=cl((SPD.v-4)/8),w=cl((SPD.v-(rpgOn?8.6:6.2))/6.5);SPD.k=w;WIND.visible=w>.03;WIND.material.uniforms.uK.value=w;const f=FOV0+k*(rpgOn?3:5);if(Math.abs(f-CAM.fov)>.02){CAM.fov=f;CAM.updateProjectionMatrix()}}
function camStep(dt,inp){
  cam.free=Math.max(0,cam.free-dt);const tall=CAM.aspect<.8;let d,ty,yaw,pit,fx=0;
  if(cam.mode==='title'){cam.yaw+=dt*.10*(pts.size?0:1);d=(tall?9.2:7.6);ty=tall?.95:1.3;yaw=cam.yaw;pit=Math.max(.02,cam.pit)}
  else if(cam.mode==='face'){cam.yaw+=angd(D.yaw+cam.off-cam.yaw)*damp(3.4,dt);d=tall?7.4:6.4;ty=tall?.9:1.2;yaw=cam.yaw;pit=.10}
  else if(cam.mode==='rpg'){{const b=(run.boss&&!$('boss').hidden&&run.boss.st!=='die'?1.20+.033*run.boss.K.top*run.boss.k:BF?.76:1)*(ULT.on&&ULT.a.u===2?(run.boss&&run.boss.st!=='die'?1.8:1.62):1);cam.bz=(cam.bz||1)+(b-(cam.bz||1))*damp(BF?4:2,dt);cam.ck=(cam.ck||1)+((D.act&&D.act.k==='ctr'&&D.act.t<.8?(D.act.m&&D.act.m.boss?.88:.70):1)-(cam.ck||1))*damp(9,dt);d=(tall?20:14)*cam.bz*cam.ck}{const B=run.boss,on=B&&!$('boss').hidden&&B.st!=='die'&&!ULT.on,k=damp(2.2,dt);let x=0,z=0;if(on){x=(B.x-D.x)*.33;z=(B.z-D.z)*.33;const q=Math.hypot(x,z);if(q>3){x*=3/q;z*=3/q}}cam.fx=(cam.fx||0)+(x-(cam.fx||0))*k;cam.fz=(cam.fz||0)+(z-(cam.fz||0))*k}ty=(tall?.4:.9)+((D.big||1)-1)*(run.boss&&run.boss.st!=='die'?2.3:1.55);yaw=cam.yaw;pit=cam.pit;fx=0;pit=cl(pit,.35,1.2)}
  else{const f=ball.state==='fly'||ball.state==='back';if(cam.free<=0&&D.v>.6&&!f){const a=angd(D.yaw+Math.PI-cam.yaw);cam.yaw+=a*damp(Math.abs(a)>2.5?.35:1.25,dt)*cl(D.v/3)}
    if(cam.free>0||D.petV>0)cam.hush=1;if(cam.side==null)cam.hush=0;if(cam.side!=null&&!cam.hush&&!pts.size&&!D.climb&&D.v<1.2){cam.yaw+=angd(cam.side-cam.yaw)*damp(1.7,dt)}
    if(cam.free<=0&&D.v>.6)cam.pit+=(.26-cam.pit)*damp(1,dt);d=(tall?12.6:9.8)+D.v*.20;ty=tall?1.25:1.5;yaw=cam.yaw;pit=cam.pit;fx=.35*Math.min(1,D.v/6);if(cam.side!=null&&!cam.hush&&!D.climb){fx=1.35;d+=.8}if(D.climb){const c=D.climb,up=c.ph==='perch'||c.ph==='mount';if(cam.free>0&&up)c.look=1;if(cam.free<=0&&!c.look){cam.yaw+=angd((up?c.T.branch+.75:c.phi+.5)-cam.yaw)*damp(up?1.6:3,dt);cam.pit+=((up?.13:.10)-cam.pit)*damp(2,dt)}d+=up?2.6:1.6;ty=1.7}}
  d*=cam.zoom;const k=cam.mode==='follow'?9:4,k_=0;let px=D.x+Math.sin(D.yaw)*(.05+fx),pz=D.z+Math.cos(D.yaw)*(.05+fx);
  if(cam.mode==='rpg'){px+=cam.fx;pz+=cam.fz+Math.cos(cam.yaw)*(tall?1.7:.5)}va.set(px,ty+(D.climb||D.leap?D.y+D.gy:D.y*.35),pz);if(camInit)ct.copy(va);ct.lerp(va,damp(k,dt));
  // 카메라가 울타리 밖으로 나가면 위에서 내려다보기
  const kx=ct.x+Math.sin(yaw)*d*.96,kz=ct.z+Math.cos(yaw)*d*.96;let out=0;if(!D.climb&&!D.leap)FENCES.forEach((f,i)=>{const c=Math.hypot(kx-f.x,kz-f.z),q=Math.hypot(D.x-f.x,D.z-f.z);if(q>f.R+22)return;out=Math.max(out,D.reg===i?cl((c-f.R+1.6)/4)*(D.hop?.4:1):cl((f.R+2-c)/4)*cl((f.R+9-q)/4))});cam.up+=((cam.mode==='follow'?out:0)-cam.up)*(camInit?1:damp(4,dt));pit=Math.max(pit,pit+(.86-pit)*cam.up);
  const c=Math.cos(pit),raw=cam.mode==='rpg'||(D.climb&&D.climb.ph==='perch')?99:clear(ct.x,ct.z,Math.sin(yaw),Math.cos(yaw),c*d)/c,dm=Math.max(6.6,raw);cam.blk=raw<6.6;
  if(raw<d*.62&&cam.free<=0){const l=clear(ct.x,ct.z,Math.sin(yaw+.35),Math.cos(yaw+.35),c*d),r=clear(ct.x,ct.z,Math.sin(yaw-.35),Math.cos(yaw-.35),c*d);cam.yaw+=(l>=r?1:-1)*dt*1.5}  // 가리면 옆으로 비켜 서기
  cam.dist+=(Math.min(d,dm)-cam.dist)*(camInit?1:damp(dm<cam.dist?16:3,dt));d=cam.dist;vb.set(ct.x+Math.sin(yaw)*c*d,Math.max(.35,ct.y+Math.sin(pit)*d),ct.z+Math.cos(yaw)*c*d);
  if(camInit)cp.copy(vb);cp.lerp(vb,damp(cam.mode==='follow'||cam.mode==='rpg'?14:5,dt));camInit=false;CAM.position.copy(cp);CAM.lookAt(ct);if(cam.shake>0){cam.shake=Math.max(0,cam.shake-dt*1.6);const q=cam.shake*cam.shake*.9;CAM.position.x+=rr(q);CAM.position.y+=rr(q);CAM.position.z+=rr(q)}
  if(ULT.on)ultCam();
}
function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio(DPR);R.setSize(w,h,false);CAM.aspect=w/h;CAM.fov=FOV0=w<h?40:32;CAM.updateProjectionMatrix();last=0}   // last=0: 크기를 바꾸면 그림이 지워지므로 다음 장면을 건너뛰지 않고 바로 그림
addEventListener('resize',size);

/* ========== 15. 반복 + 느려지면 털 겹 수부터 줄이기 ========== */
let last=0,acc=0,cnt=0,good=0,cap=0,warm=1.2,lv=0,birdAt=4;
const STEPS=[[30,2,.8],[26,1.75,.7],[22,1.5,.6],[18,1.3,.48],[15,1.15,.38],[12,1,.28],[10,.8,.18]],GFX=[['자동',-1],['가볍게',5],['선명하게',0]];let gfx=cl(Math.floor(+store.get('gfx',0))||0,0,2);  // 털 겹, 선명도, 풀 양
function level(i){lv=i;const[n,d,g]=STEPS[i];furCap=n;if(layers>n)setLayers(n);grass.geometry.instanceCount=Math.floor(GTUFT*g);const p=Math.min(devicePixelRatio||1,d);if(p!==DPR){DPR=p;size()}}
function tune(fps){
  $('stat').textContent=`초당 ${Math.round(fps)}장, 털 ${layers}겹`;if(window.NOTUNE)return;
  if(gfx)return;                                  // 잠깐 한 번 끊긴 것으로는 안 내리고, 느린 상태가 두 번 이어질 때만 내림
  if(fps<50||slowR>.22){good=0;if(++badN>1&&lv<STEPS.length-1){badN=0;cap=lv+1;capT=0;level(Math.min(STEPS.length-1,lv+(fps<30?2:1)));store.set('gfxLv',gapMin>28&&lv===STEPS.length-1?3:lv)}}   // 절전 모드(30장 고정)는 최저로 기억하지 않음
  else{badN=0;if(fps>57&&slowR<.05){if(cap&&++capT>capW){cap--;capT=0;capW*=2}if(lv>cap&&++good>9){good=0;level(lv-1);store.set('gfxLv',lv)}}else good=0}   // 오래 부드러우면 다시 올려 봄(실패할수록 더 오래 기다림)
}
function step(dt){
  if(paused)return;if(rpgOn)dt=rpgTime(dt);T0+=dt;const inp=input();
  if(state==='play'&&count<=0||D.v>.01||D.air||D.crouch>0)drive(inp,dt);
  touchW*=1-damp(5,dt);furU.uTouch.value.w=touchW;
  animate(T0,dt);ballStep(dt);gameStep(dt);rpgStep(dt);walkStep(dt);palStep(dt);snsStep(dt);fxStep(dt);pottyFx(dt);camStep(dt,inp);spdStep(dt);furLod();
  DL.target.position.set(D.x,.9+(D.gy+(D.leap?D.y:0))*.8,D.z);DL.position.copy(DL.target.position).addScaledVector(SUN,11);
  GR.uT.value=T0;GR.uC.value.set(ct.x*.62+cp.x*.38,ct.z*.62+cp.z*.38);GR.uDog.value.set(D.x,D.y+D.gy,D.z);SEE.value.set(D.x,D.y+D.gy+1.6*(D.big||1),D.z,(rpgOn?3.6:2.4)*(D.big||1));SEET.value.set(D.x,1.3+D.gy,D.z,rpgOn||(D.climb&&D.climb.look)?1.9*(D.big||1):cam.mode==='follow'&&Math.hypot(D.x,D.z)>OUTR-16&&D.reg<0?2.4:cam.blk&&cam.mode==='follow'?1.7:0);if(ULT.on&&ultCine()){const a=ULT.a;const q=a.u?ultEye(a):a.t<UT.fall?[D.x,D.y+1.6,D.z]:a.t<UT.hit-.17?[a.x,(ULT.y||9)+1,a.z]:[a.x,4,a.z-3];const c=CAM.position,d=[q[0]-c.x,q[1]-c.y,q[2]-c.z],k=1+(a.t<UT.fall?4.5:2)/(Math.hypot(...d)||1);SEE.value.set(c.x+d[0]*k,c.y+d[1]*k,c.z+d[2]*k,11);SEET.value.set(c.x+d[0]*k,c.y+d[1]*k,c.z+d[2]*k,9)}else SKY.position.set(cp.x,0,cp.z);SKY.rotation.y+=dt*.0016;farStep();GR.uSplash.value+=((D.wet?.25+Math.min(1,D.v/3):0)-GR.uSplash.value)*damp(4,dt);treeCull(dt);
  if(T0>birdAt){birdAt=T0+3+Math.random()*7;sfx('bird')}
}
let slow=0,slowR=0,badN=0,capT=0,capW=100,worst=0,tuneQ=0,gapMin=99,gapNow=99,raf0=0;
const setGfx=i=>{gfx=i;store.set('gfx',i);cap=good=badN=capT=0;capW=100;level(i?GFX[i][1]:cl(Math.floor(+store.get('gfxLv',2))||0,0,STEPS.length-1));$('gfxB').textContent='화질 '+GFX[i][0]};
function frame(now){
  requestAnimationFrame(frame);if(raf0)gapNow=Math.min(gapNow,Math.max(4,now-raf0));raf0=now;if(last&&now-last<9.7)return;   // 120번 켜지는 화면은 60번으로 고르게(들쭉날쭉한 것이 더 버벅여 보임)
  if(ULT.on)document.body.classList.toggle('pz',paused);const raw=last?now-last:16,ms=Math.min(raw,250);last=now;if(tuneQ){tune(tuneQ);tuneQ=0}
  step(Math.min(ms/1000,.05));R.render(SC,CAM);
  if((warm-=ms/1000)>0||paused)return;if(ULT.on||raw>400||rpgOn&&run.phase!=='fight'){acc=cnt=slow=worst=0;return}
  acc+=ms;cnt++;worst=Math.max(worst,ms);if(ms>(gapMin>10&&gapMin<12.5?27:21))slow++;                     // 90번 켜지는 화면은 한 박자 쉰 22ms까지 정상으로 봄
  if(acc>900){gapMin=gapNow;gapNow=99;if(cnt>2){slowR=Math.max(0,slow-1)/(cnt-1);tuneQ=1000*(cnt-1)/(acc-worst)}acc=cnt=slow=worst=0}
}
setTimeout(()=>{try{build();gearInit();rpgInit();setGfx(gfx);$('gfxB').onclick=()=>{audio();setGfx((gfx+1)%3)};friendsInit();snsInit();size();setMute(muted);home();cam.yaw=.55;D.sit=1;for(const L of LEGS)neutral(L,L.p);for(let i=0;i<40;i++)step(.016);for(const f of FX){f.s.material.map=fxT.dust}R.compile(SC,CAM);R.render(SC,CAM);$('load').classList.add('off');
  window.BAO={snd:(c,o)=>{const a=[AC,OUT];if(c){AC=c;OUT=c.createGain();const k=c.createDynamicsCompressor();k.threshold.value=-11;k.knee.value=8;k.ratio.value=5;k.attack.value=.003;k.release.value=.11;OUT.gain.value=.9;OUT.connect(k);k.connect(c.destination);if(!NOISE){NOISE=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=NOISE.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}for(const k in SLAST)delete SLAST[k];o(SFX,typeof musStep==='function'?musStep:null)}AC=a[0];OUT=a[1]},gear:(k,m)=>k==='w'?(setWeapon({m}),WPN.children[0]):k==='h'?(setHat({m}),HAT.children[0]):(setNeck({m,r:2}),NECK.children[0]),wpnDir:()=>V(0,1,0).applyQuaternion(WPN.quaternion),wGapNow:()=>{for(const q of wS){if(!q.l)q.l=V(...q.p()).sub(vd.set(...BONES[q.b].a));B[q.b].localToWorld(q.c.copy(q.l))}return wGap(WPN.position,WPN.quaternion)},ULT,UT,ult,get T0(){return T0},catsOf,SNS,SD,get MARK(){return MARK},SPOT,allPosts,repliesFor,openSns,openOne,openW,closeS,addPost,pillGo,snapBao,R,FENCES,ZONE,POND,HURDLE,BIGB,get HIT(){return HIT},FR,TREE,climbStart,climbOff,walkJump,get WALK(){return walkCtx()},RPG,setWeapon,setCloth,setHat,setNeck,D,POOS,POOL,potty,LEGS,cam,JOY,ball,BONE,step,start,home,finish,ACT,KEY,throwBall,level,petAt,render:()=>R.render(SC,CAM),get B(){return B},V,CAM,snapCam(){camInit=true;step(.001)},info:()=>({state,score,left,lv,tris:R.info.render.triangles,calls:R.info.render.calls,err:R.getContext().getError()}),set(o){if('left'in o)left=o.left;if('count'in o)count=o.count}};
  if(!window.MANUAL)requestAnimationFrame(frame)}catch(e){$('load').textContent='바오를 불러오지 못했어요. 새로고침해 주세요.';throw e}},30);
/* ========== 16. 장비 모양: 무기, 옷, 모자, 목걸이 ========== */
const gm=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.5,...o});
const cyl=(r1,r2,h,y,c,seg=12)=>{const g=new THREE.CylinderGeometry(r1,r2,h,seg);g.translate(0,y,0);return[g,c]};
const sphG=(r,x,y,z,c,sx=1,sy=1,sz=1)=>{const g=new THREE.SphereGeometry(r,14,10);g.scale(sx,sy,sz);g.translate(x,y,z);return[g,c]};
const boxG=(a,b,c,x,y,z,col,rz=0)=>{const g=new THREE.BoxGeometry(a,b,c);g.rotateZ(rz);g.translate(x,y,z);return[g,col]};

/* ---------- 재질: 한 번에 그리면서 부품마다 나무결·쇠결·가죽·돌·천·보석 결을 다르게 ---------- */
const MT={paint:0,wood:1,steel:2,gold:3,leather:4,stone:5,cloth:6,gem:7,veg:8,bone:9,fur:10,straw:11},GT={value:0};
// 강화 1~10단계 빛깔
const UPC=['','#f4fbff','#d2f531','#17c463','#3fd0ff','#3a7bff','#9a52ff','#ff5ec4','#ff8a1e','#ffcc22','#ffffff'],UPN=['','흰빛','연두빛','초록빛','하늘빛','파란빛','보랏빛','분홍빛','주황빛','황금빛','무지개빛'];
const NS3=`float hs3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.54);}
float ns3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs3(i),hs3(i+vec3(1,0,0)),f.x),mix(hs3(i+vec3(0,1,0)),hs3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs3(i+vec3(0,0,1)),hs3(i+vec3(1,0,1)),f.x),mix(hs3(i+vec3(0,1,1)),hs3(i+vec3(1)),f.x),f.y),f.z);}
vec3 rnb(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}`;
function gMat(o={}){
  const u={uUp:{value:o.up||0},uT:GT,uGc:{value:new THREE.Color(UPC[o.up||0]||'#fff')},uEl:{value:new THREE.Color(o.el||'#000')}};
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0,envMap:ENV,envMapIntensity:envK*1.15,side:o.side||THREE.FrontSide});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aM;varying vec3 vO;varying vec2 vM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vM=aM;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vO;varying vec2 vM;uniform float uUp,uT;uniform vec3 uGc,uEl;float gR,gB,gV,gE=0.;${NS3}
float hgt(vec3 p){int k=int(vM.x+.5);gR=.45;gB=.004;gV=.05;
 if(k==1){gR=.72;gB=.020;gV=.34;float a=ns3(p*vec3(15.,1.5,15.)),b=ns3(p*vec3(46.,4.,46.));return abs(fract(a*3.2)-.5)*1.15+.45*b;}
 if(k==2){gR=.24+.20*ns3(p*7.);gB=.007;gV=.13;return ns3(p*vec3(90.,7.,90.))*.55+ns3(p*11.)*.45;}
 if(k==3){gR=.22+.16*ns3(p*9.);gB=.012;gV=.14;return ns3(p*17.)*.8+ns3(p*60.)*.2;}
 if(k==4){gR=.66;gB=.013;gV=.30;return ns3(p*34.)*.6+ns3(p*80.)*.4;}
 if(k==5){gR=.88;gB=.040;gV=.36;return ns3(p*8.)*.55+ns3(p*21.)*.45;}
 if(k==6){gR=.94;gB=.008;gV=.20;float f=1.-smoothstep(.004,.012,length(fwidth(p)));return .5+.5*mix(0.,sin((p.x+p.z)*230.)*sin(p.y*230.),f)*.7+.5*(ns3(p*9.)-.5);}
 if(k==7){gR=.07;gB=.0;gV=.0;return 0.;}
 if(k==8){gR=.52;gB=.016;gV=.20;return ns3(p*vec3(5.,26.,5.))*.7+ns3(p*48.)*.3;}
 if(k==9){gR=.46;gB=.010;gV=.15;return ns3(p*13.)*.6+ns3(p*vec3(50.,8.,50.))*.4;}
 if(k==10){gR=.98;gB=.030;gV=.34;return ns3(p*32.)*.6+ns3(p*70.)*.4;}
 if(k==11){gR=.82;gB=.022;gV=.36;float a=atan(p.z,p.x),r=length(p.xz);return .5+.5*sin(r*150.+sin(a*40.)*1.3)*step(p.y,.06)+.35*sin(p.y*150.+sin(a*40.))*step(.06,p.y);}
 return ns3(p*40.);}`)
     .replace('#include <color_fragment>',`#include <color_fragment>\nfloat hg=hgt(vO);diffuseColor.rgb*=1.+gV*(hg-.5)*2.;
vec3 gc=uGc;float gk=vM.y*step(.5,uUp);if(uUp>9.5)gc=mix(vec3(1.),rnb(fract(vO.y*.34+vO.x*.2-uT*.30)),.86);
{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,gc*(.30+.95*l),gk*min(.66,.34+.035*uUp));}`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=(vM.x>1.5&&vM.x<3.5)?mix(.50,.30,gk*.6):0.;')
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec2 dh=vec2(dFdx(hg),dFdy(hg))*gB;vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2);normal=normalize(abs(dt)*normal-gr);}`)
     .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n{float rm=1.-max(0.,dot(normal,normalize(vViewPosition)));totalEmissiveRadiance+=diffuseColor.rgb*(pow(rm,3.)*.35+(vM.x>1.5&&vM.x<3.5?.16:0.));
if(vM.x>6.5&&vM.x<7.5){vec3 q=floor(normal*5.+vO*9.);totalEmissiveRadiance+=diffuseColor.rgb*(.34+.5*hs3(q)+.9*pow(rm,2.));}
totalEmissiveRadiance+=uEl*vM.y*(.20+.10*sin(uT*5.+vO.y*6.));
if(gk>0.){float b=fract(vO.y*.42+vO.x*.25-uT*.62),w=smoothstep(.0,.10,b)*(1.-smoothstep(.10,.34,b)),c=smoothstep(.05,.10,b)*(1.-smoothstep(.10,.15,b));
 totalEmissiveRadiance+=gk*(gc*(.35+.65*dot(diffuseColor.rgb,vec3(.4,.5,.1)))*((.06+.016*uUp)*(.75+.25*sin(uT*3.2))+w*(.34+.055*uUp)+pow(rm,2.)*(.15+.05*uUp))+vec3(c*(.35+.05*uUp)));}}`)};
  m.customProgramCacheKey=()=>'gear';m.userData.u=u;return m}
// 강화 빛 껍질: 테두리에서 아지랑이처럼 피어오름
const AURV=`attribute vec2 aM;uniform float uUp,uT;varying vec3 vO,vN,vE;varying float vM;${NS3}void main(){vO=position;vM=aM.y;float k=(.030+.0085*uUp)*aM.y;vec3 p=position+normal*k*(1.+1.1*ns3(position*5.+vec3(0.,-uT*2.2,0.)));vec4 w=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vE=normalize(-w.xyz);gl_Position=projectionMatrix*w;}`,
AURF=`uniform float uUp,uT;uniform vec3 uGc;varying vec3 vO,vN,vE;varying float vM;${NS3}void main(){float f=1.-abs(dot(normalize(vN),normalize(vE)));vec3 c=uUp>9.5?mix(vec3(1.),rnb(fract(vO.y*.34+vO.x*.2-uT*.30)),.9):uGc;float n=ns3(vO*6.+vec3(0.,-uT*2.6,0.));float e=1.-f;float a=pow(e,1.6)*(.25+1.1*n)*(.10+.055*uUp)*vM;gl_FragColor=vec4(mix(c,vec3(1.),.18*n),min(.62,a));
#include <colorspace_fragment>
}`,
TWKV=`attribute float aP;uniform float uUp,uT,uPx;varying float vA;varying float vH;void main(){float t=fract(aP*7.31+uT*(.45+.35*fract(aP*3.7)));vA=sin(t*3.1416);vA*=vA;vH=aP;vec3 p=position+vec3(0.,t*.22,0.);vec4 w=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;gl_PointSize=uPx*(.16+.014*uUp)*(.5+.5*fract(aP*13.1))*(.25+vA)/-w.z;}`,
TWKF=`uniform vec3 uGc;uniform float uUp,uT;varying float vA,vH;vec3 rnb(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float s=max(0.,1.-length(q)*1.2);float r=max(0.,1.-(q.x*9.+q.y*1.05))+max(0.,1.-(q.y*9.+q.x*1.05));float a=clamp(s*s*.8+r*1.3,0.,1.)*vA;if(a<.02)discard;vec3 c=uUp>9.5?rnb(fract(vH*5.+uT*.2)):uGc;gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.35,.9,a)),a);
#include <colorspace_fragment>
}`;
function upGlow(g,up,grp){                                     // 강화한 무기에 껍질과 반짝이 붙이기
  const u={uUp:{value:up},uT:GT,uGc:{value:new THREE.Color(UPC[up])},uPx:{value:900}},flag=o=>{o.userData.glow=1;o.frustumCulled=false;o.castShadow=false;grp.add(o);return o};
  if(up>=3){const a=flag(new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:AURV,fragmentShader:AURF,uniforms:u,transparent:true,depthWrite:false})));a.renderOrder=3;a.userData.keep=1}
  const n=6+up*4,P_=new Float32Array(n*3),A=new Float32Array(n),p=g.attributes.position,m=g.attributes.aM;let k=0;for(let i=0;i<n&&k<4000;k++){const j=Math.floor(Math.random()*p.count);if(m.getY(j)<.5)continue;P_[i*3]=p.getX(j);P_[i*3+1]=p.getY(j);P_[i*3+2]=p.getZ(j);A[i++]=Math.random()}
  const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(P_,3));q.setAttribute('aP',new THREE.BufferAttribute(A,1));const t=flag(new THREE.Points(q,new THREE.ShaderMaterial({vertexShader:TWKV,fragmentShader:TWKF,uniforms:u,transparent:true,depthWrite:false})));t.renderOrder=4;t.onBeforeRender=r=>{u.uPx.value=r.domElement.height/(2*Math.tan(CAM.fov*Math.PI/360))}}

/* ---------- 모양 만드는 도구: 부품 = [도형, 색, 재질, 강화 빛 세기] ---------- */
const pt=(g,c,m='paint',gl=1)=>[g,c,m,gl];
function mergeG(L){let nv=0,ni=0;const Q=L.map(([g,c,m,gl])=>{const n=g.attributes.position.count,ix=g.index?g.index.array:null;nv+=n;ni+=ix?ix.length:n;return{g,c,m:MT[m||'paint'],gl:gl??1,n,ix}}),P_=new Float32Array(nv*3),N=new Float32Array(nv*3),C=new Float32Array(nv*3),M=new Float32Array(nv*2),I=new Uint32Array(ni);let v=0,i=0;const k=new THREE.Color();
  for(const q of Q){P_.set(q.g.attributes.position.array,v*3);N.set(q.g.attributes.normal.array,v*3);if(q.g.attributes.color)C.set(q.g.attributes.color.array,v*3);else{k.set(q.c||'#fff');for(let j=0;j<q.n;j++){C[(v+j)*3]=k.r;C[(v+j)*3+1]=k.g;C[(v+j)*3+2]=k.b}}for(let j=0;j<q.n;j++){M[(v+j)*2]=q.m;M[(v+j)*2+1]=q.gl}if(q.ix)for(let j=0;j<q.ix.length;j++)I[i++]=q.ix[j]+v;else for(let j=0;j<q.n;j++)I[i++]=v+j;v+=q.n;if(!q.g.userData.keep)q.g.dispose()}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P_,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('aM',new THREE.BufferAttribute(M,2));g.setIndex(new THREE.BufferAttribute(I,1));g.userData.keep=1;return g}
const tf=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>{if(s!==1)Array.isArray(s)?g.scale(...s):g.scale(s,s,s);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);g.translate(x,y,z);return g};
const mv=(p,...a)=>(tf(p[0],...a),p),all=(L,...a)=>L.map(p=>mv(p,...a));
// 물레로 깎은 모양: [반지름, 높이] 점을 부드럽게 이음
function lat(pts,c,m,gl,seg=30,sm=3){let P_=pts.map(p=>new THREE.Vector2(Math.max(.0005,p[0]),p[1]));if(sm>1)P_=new THREE.SplineCurve(P_).getPoints((pts.length-1)*sm).map(p=>new THREE.Vector2(Math.max(.0005,p.x),p.y));return pt(new THREE.LatheGeometry(P_,seg),c,m,gl)}
// 굵기가 변하는 관. 색은 함수도 됨 (u 길이 0~1, a 둘레 각도)
function tubeV(pts,r,c,m,gl,o={}){const n=o.seg||30,k=o.rad||10,cv=new THREE.CatmullRomCurve3(pts.map(p=>V(...p)),!!o.loop),F=cv.computeFrenetFrames(n,!!o.loop),P_=[],C=[],I=[],q=new THREE.Color(),fl=o.flat||[1,1];
  for(let i=0;i<=n;i++){const u=i/n,p=cv.getPointAt(u),R=typeof r==='function'?r(u):r,N=F.normals[i],B_=F.binormals[i];for(let j=0;j<=k;j++){const a=j/k*6.2832,w=o.wob?1+o.wob*(vn(u*9+2,Math.cos(a)*1.6+5,Math.sin(a)*1.6+3)-.5):1,x=Math.cos(a)*R*fl[0]*w,y=Math.sin(a)*R*fl[1]*w;P_.push(p.x+N.x*x+B_.x*y,p.y+N.y*x+B_.y*y,p.z+N.z*x+B_.z*y);if(typeof c==='function'){q.set(c(u,a));C.push(q.r,q.g,q.b)}}}
  for(let i=0;i<n;i++)for(let j=0;j<k;j++){const a=i*(k+1)+j,b=a+k+1;I.push(a,a+1,b,b,a+1,b+1)}
  if(!o.loop)for(const e of[0,1]){const b=P_.length/3,p=cv.getPointAt(e),t=cv.getTangentAt(e).multiplyScalar(e?1:-1).multiplyScalar((typeof r==='function'?r(e):r)*.45);P_.push(p.x+t.x,p.y+t.y,p.z+t.z);if(C.length){q.set(c(e,0));C.push(q.r,q.g,q.b)}for(let j=0;j<k;j++){const a=e*n*(k+1)+j;e?I.push(a,a+1,b):I.push(a+1,a,b)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P_,3));if(C.length)g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();
  {const N=g.attributes.normal;for(let i=0;i<=n;i++){const a=i*(k+1),b=a+k;for(let t=0;t<3;t++){const s=N.array[a*3+t]+N.array[b*3+t];N.array[a*3+t]=N.array[b*3+t]=s}const l=Math.hypot(N.array[a*3],N.array[a*3+1],N.array[a*3+2])||1;for(let t=0;t<3;t++)N.array[a*3+t]=N.array[b*3+t]=N.array[a*3+t]/l}}return pt(g,typeof c==='function'?null:c,m,gl)}
// 날: 단면을 길이로 밀어 만듦. 모서리는 날카롭고 길이 방향은 매끈. 가운데 홈과 밝은 날 끝
const PB=[[-1,0],[-.60,.72],[-.24,1],[-.13,.52],[.13,.52],[.24,1],[.60,.72],[1,0]],PL=[[-1,0],[-.5,.75],[0,1],[.5,.75],[1,0]],P1=[[-1,.6],[-.55,1],[.2,.9],[1,0]];
function bladeV(L,w,o={}){const pf=o.pf||PB,n=o.rows||30,t=o.t||.05,cx=o.cx||(()=>0),cz=o.cz||(()=>0),y0=o.y0||0,yy=o.y||(u=>u*L),pr=[...pf,...pf.slice(1,-1).reverse().map(([x,z])=>[x,-z])];if(pf===P1)pr.splice(pf.length,0);const M=pr.length,S0=new THREE.Color(o.c||'#d5dde6'),S1=new THREE.Color(o.edge||'#ffffff'),S2=new THREE.Color(o.in||S0),P_=[],C=[],I=[];
  for(let s=0;s<M;s++){const a=pr[s],b=pr[(s+1)%M],ed=Math.max(Math.abs(a[0]),Math.abs(b[0]))>.99,inn=Math.abs(a[0])<.25&&Math.abs(b[0])<.25,q=ed?S1:inn?S2:S0,b0=P_.length/3;for(let i=0;i<=n;i++){const u=i/n,W=Math.max(.0004,w(u)),T=t*Math.min(1,W/(w(0)||.1)*1.1)*(1-.45*u);for(const p of[a,b]){P_.push(cx(u)+p[0]*W,y0+yy(u),cz(u)+p[1]*T);C.push(q.r,q.g,q.b)}}for(let i=0;i<n;i++){const k=b0+i*2;I.push(k,k+2,k+1,k+1,k+2,k+3)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P_,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();return pt(g,null,o.m||'steel',o.gl??1)}
// 두께와 둥근 모서리가 있는 판
const shp=f=>{const s=new THREE.Shape();f(s);return s},poly=P_=>shp(s=>{P_.forEach((p,i)=>i?s.lineTo(...p):s.moveTo(...p));s.closePath()});
const ext=(s,d,bv,c,m,gl,cs=14)=>{const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:4,curveSegments:cs,steps:1});g.translate(0,0,-d/2);return pt(g,c,m,gl)};
const starS=(R_,r,n=5)=>poly(Array.from({length:n*2},(_,i)=>{const a=i*Math.PI/n,q=i%2?r:R_;return[Math.sin(a)*q,Math.cos(a)*q]})),heartS=k=>shp(s=>{s.moveTo(0,-.9*k);s.bezierCurveTo(-.5*k,-.45*k,-1.05*k,-.05*k,-.95*k,.45*k);s.bezierCurveTo(-.85*k,.95*k,-.2*k,.95*k,0,.45*k);s.bezierCurveTo(.2*k,.95*k,.85*k,.95*k,.95*k,.45*k);s.bezierCurveTo(1.05*k,-.05*k,.5*k,-.45*k,0,-.9*k)});
const ball_=(r,x,y,z,c,m='gold',gl=1,s=[1,1,1])=>pt(tf(new THREE.SphereGeometry(r,r<.05?14:r<.105?18:28,r<.05?10:r<.105?12:20),x,y,z,0,0,0,s),c,m,gl),gem=(r,x,y,z,c,s=[1,1,1],d=1)=>pt(tf(new THREE.OctahedronGeometry(r,d),x,y,z,0,0,0,s),c,'gem',1);
const ring_=(R_,r,c,m,gl,o={})=>pt(tf(new THREE.TorusGeometry(R_,r,o.a||12,o.b||44),...(o.t||[0,0,0])),c,m,gl);
const GOLD='#e9b93c',WD='#7a4f2c',LT='#6b3f26',ST_='#d3dce6';
// 자루: 나무 심 + 가죽 끈 감기 + 둥근 끝
const grip=(y0=-.30,y1=.10,o={})=>{const c=o.c||LT,r=o.r||.042,n=Math.round((y1-y0)/.055),H=[];for(let i=0;i<=n*8;i++){const a=i/8*6.2832;H.push([Math.cos(a)*r,y0+(y1-y0)*i/(n*8),Math.sin(a)*r])}return[lat([[r*.9,y0],[r,(y0+y1)/2],[r*.9,y1]],o.w||'#4a2f1c','wood',.1,16,2),tubeV(H,.0155,c,'leather',.1,{seg:n*12,rad:6,flat:[1,1.7]}),...(o.np?[]:[lat([[.001,y0-.115],[.05,y0-.10],[.066,y0-.06],[.05,y0-.02],[.034,y0],[.05,y0+.015],[.034,y0+.03]],o.p||GOLD,'gold',.5,24)])]};
const shaft=(y0,y1,r,c=WD,o={})=>tubeV(Array.from({length:7},(_,i)=>{const u=i/6;return[(o.b||0)*Math.sin(u*7+1),y0+(y1-y0)*u,(o.b||0)*Math.cos(u*6)]}),o.r||(u=>r*(1+.08*Math.sin(u*9))),c,o.m||'wood',o.gl??.25,{seg:36,rad:14,wob:o.wob??.12});
const wrap=(y0,y1,r,c,m='leather',gl=.2,w=.014)=>{const n=Math.max(2,Math.round((y1-y0)/(w*2.9))),H=[];for(let i=0;i<=n*8;i++){const a=i/8*6.2832;H.push([Math.cos(a)*r,y0+(y1-y0)*i/(n*8),Math.sin(a)*r])}return tubeV(H,w,c,m,gl,{seg:n*12,rad:6,flat:[1,1.5]})};
const collar=(y,r,c=GOLD)=>lat([[r*.9,y-.045],[r*1.25,y-.035],[r*1.12,y],[r*1.25,y+.035],[r*.9,y+.045]],c,'gold',.6,24);
const leaf=(L,w,x,y,z,rx,ry,rz,c='#6cab3c',m='veg',gl=.6)=>mv(bladeV(L,u=>w*Math.pow(Math.sin(Math.min(1,u*.96+.04)*Math.PI),.8),{pf:PL,t:.012,rows:12,c,edge:c,cz:u=>-.25*L*u*u,m,gl}),x,y,z,rx,ry,rz);
const feather=(L,w,x,y,z,rx,ry,rz,c='#ffffff',e='#dfe9f8')=>mv(bladeV(L,u=>w*Math.pow(Math.sin(Math.min(1,u*.9+.1)*Math.PI),.6),{pf:PL,t:.016,rows:12,c,edge:e,cx:u=>-.18*L*u*u,m:'paint'}),x,y,z,rx,ry,rz);
const TAPER=(w,a=.80,k=1)=>u=>u<a?w*(1-.10*u/a):w*(1-.10)*Math.pow((1-u)/(1-a),k);
// 활 몸: 위아래로 휜 두 날개. f(y,부호) -> 앞뒤 위치
const LIMB=H=>[[0,0,.03],[0,H*.22,.075],[0,H*.52,.02],[0,H*.80,-.15],[0,H*.95,-.235],[0,H*1.04,-.20]];
const limbs=(H,r,c,m,o={})=>[1,-1].map(s=>tubeV(LIMB(H).map(([x,y,z])=>[x,y*s,z]),u=>r*(1.25-.75*u)*(1+(o.k||0)*Math.sin(u*26)),c,m,1,{seg:40,rad:12,flat:o.flat||[1,1.5],wob:o.wob||0}));
const WSHAPE={                                              // [부품, 길이, 그 밖]
  stick:()=>{const L=[tubeV([[-.02,-.34,0],[.02,-.05,.01],[-.02,.30,-.01],[.03,.66,.02],[-.01,1.00,0],[.05,1.24,-.01]],u=>.058-.018*u+.010*Math.exp(-Math.pow((u-.62)*16,2)),'#8a5f3a','wood',1,{seg:56,rad:14,wob:.26}),tubeV([[.01,.70,.01],[.13,.84,.03],[.20,1.00,.02],[.28,1.08,.0]],u=>.030-.016*u,'#8a5f3a','wood',1,{seg:22,rad:10,wob:.25}),tubeV([[-.01,.42,0],[-.10,.50,.02],[-.14,.58,.03]],u=>.024-.012*u,'#7f5532','wood',1,{seg:12,rad:9,wob:.2}),ball_(.040,-.02,-.345,0,'#d9b27c','wood',.3,[1,.35,1])];for(const[x,y,z,a,b]of[[.28,1.08,0,-.7,.3],[.28,1.07,0,-1.5,1.2],[.24,1.03,.01,.2,-.5],[.05,1.24,0,.4,.2],[.05,1.23,0,-.6,-1]])L.push(leaf(.26,.085,x,y,z,0,b,a));return[L,1.2]},
  bone:()=>{const W='#fff2d8',E='#ecd6ac',g=sculpt([pc(W,[0,.14,0],[0,1.10,0],.062,.066),pe(W,[-.095,1.20,0],[.118,.128,.10]),pe(W,[.095,1.20,0],[.118,.128,.10]),pe(W,[-.078,.10,0],[.088,.088,.078]),pe(W,[.078,.10,0],[.088,.088,.078]),pc(E,[0,.45,.0],[0,.80,0],.070,.070)],{h:.040,k:.03,noise:.012,nf:9});return[[...grip(-.30,.06),pt(g,null,'bone',1)],1.35]},
  carrot:()=>{const L=[lat([[.001,1.44],[.022,1.36],[.05,1.20],[.082,1.00],[.118,.72],[.150,.46],[.172,.27],[.165,.20],[.11,.165],[.001,.16]],'#f08327','veg',1,36,5)];for(let i=0;i<9;i++){const y=.28+i*.115,r=.172*(1-(y-.2)/1.25)+.004;L.push(mv(ring_(r,.006,'#c9601a','veg',1,{a:6,b:26}),0,y,0,1.5708+(i%2?.09:-.07)))}L.push(...grip(-.28,.17,{c:'#4f8a34',np:1,w:'#5f9a3a'}));for(let i=0;i<7;i++){const a=i*.9;L.push(tubeV([[0,-.24,0],[Math.cos(a)*.07,-.36,Math.sin(a)*.07],[Math.cos(a)*.16,-.47,Math.sin(a)*.16]],u=>.016-.008*u,'#5fa03a','veg',.3,{seg:8,rad:7}),leaf(.15,.06,Math.cos(a)*.12,-.42,Math.sin(a)*.12,2.2,-a+1.57,0,'#74bb45','veg',.3))}return[L,1.35]},
  /* 전사 */
  sword:()=>[[...grip(-.28,.09),tubeV([[-.27,.17,0],[-.20,.125,0],[0,.11,0],[.20,.125,0],[.27,.17,0]],u=>.030+.012*Math.sin(u*Math.PI),GOLD,'gold',.7,{seg:30,rad:12,flat:[1,1.25]}),ball_(.045,-.275,.18,0,GOLD),ball_(.045,.275,.18,0,GOLD),gem(.048,0,.12,.045,'#e0384c',[1,1,.7]),gem(.048,0,.12,-.045,'#e0384c',[1,1,.7]),bladeV(1.24,TAPER(.092,.80,.85),{y0:.13,t:.034,c:ST_,in:'#a9b6c6'})],1.42],
  axe:()=>{const H=s=>shp(p=>{p.moveTo(.03*s,.16);p.bezierCurveTo(.16*s,.17,.26*s,.24,.40*s,.36);p.bezierCurveTo(.52*s,.14,.52*s,-.14,.40*s,-.34);p.bezierCurveTo(.26*s,-.22,.16*s,-.17,.03*s,-.16);p.closePath()}),E=s=>shp(p=>{p.moveTo(.385*s,.37);p.bezierCurveTo(.58*s,.16,.58*s,-.16,.385*s,-.35);p.bezierCurveTo(.49*s,-.13,.49*s,.15,.385*s,.37)});return[[shaft(-.36,1.32,.042,WD),wrap(-.28,.08,.046,LT),collar(.90,.052),collar(1.28,.052),mv(ext(H(1),.05,.018,'#aebbc9','steel'),0,1.09,0),mv(ext(E(1),.012,.014,'#f4f8fc','steel'),0,1.09,0),mv(ext(shp(p=>{p.moveTo(-.03,.10);p.lineTo(-.30,.03);p.lineTo(-.30,-.03);p.lineTo(-.03,-.10);p.closePath()}),.05,.016,'#8f9cac','steel'),0,1.09,0),lat([[.05,1.30],[.055,1.34],[.03,1.42],[.001,1.52]],ST_,'steel',1,20),gem(.05,.14,1.09,.05,'#ff8a2a',[1,1,.5]),gem(.05,.14,1.09,-.05,'#ff8a2a',[1,1,.5]),lat([[.001,-.42],[.05,-.40],[.055,-.36],[.04,-.33]],GOLD,'gold',.5,20)],1.45]},
  hammer:()=>{const rr_=(a,b,r)=>shp(s=>{s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)}),L=[shaft(-.36,1.02,.044,WD),wrap(-.28,.08,.048,LT),collar(.90,.058)];const X=(a,d,x,c,m)=>mv(ext(rr_(a,a,.07),d,.022,c,m,1,5),x,1.12,0,0,1.5708);L.push(X(.155,.40,0,'#8a93a3','stone'),X(.185,.055,-.255,GOLD,'gold'),X(.185,.055,.255,GOLD,'gold'),X(.165,.05,-.315,'#a3adbc','steel'),X(.165,.05,.315,'#a3adbc','steel'));for(const s of[1,-1]){L.push(ball_(.066,0,1.07,.175*s,'#ffd76a','gold',1,[1.15,.9,.35]));for(const[x,y,r]of[[-.085,1.15,.032],[-.032,1.195,.036],[.032,1.195,.036],[.085,1.15,.032]])L.push(ball_(r,x,y,.175*s,'#ffd76a','gold',1,[1,1.15,.5]))}for(const x of[-.255,.255])for(let i=0;i<4;i++){const a=i*1.5708+.785;L.push(ball_(.020,x,1.12+Math.cos(a)*.24,Math.sin(a)*.24,'#fff0b0'))}L.push(lat([[.001,-.42],[.05,-.40],[.055,-.36],[.04,-.33]],GOLD,'gold',.5,20));return[L,1.42]},
  spear:()=>{const L=[shaft(-.55,1.18,.036,'#8a5a30'),wrap(-.24,.06,.040,'#7d2f2f'),wrap(.34,.46,.040,'#c43a3a','cloth'),collar(1.20,.046),lat([[.046,1.16],[.060,1.24],[.040,1.34],[.030,1.38]],GOLD,'gold',1,24),bladeV(.56,u=>.034+.088*Math.pow(Math.sin(Math.min(1,u*.78+.10)*Math.PI),1.2)*(1-u*.2)-(u>.9?(u-.9)*.34:0),{y0:1.33,t:.040,c:ST_,in:'#b9c6d6',pf:PL}),lat([[.001,-.64],[.03,-.60],[.046,-.55],[.03,-.52]],GOLD,'gold',.4,20)];for(const s of[1,-1])L.push(mv(bladeV(.26,u=>.034*(1-u),{t:.024,cx:u=>.10*Math.sin(u*2.4),pf:PL,rows:14}),.035*s,1.27,0,0,s>0?0:Math.PI,-.9*s));for(let i=0;i<14;i++){const a=i/14*6.283,r=.055+.03*(i%3);L.push(tubeV([[Math.cos(a)*.035,1.16,Math.sin(a)*.035],[Math.cos(a)*r,1.08,Math.sin(a)*r],[Math.cos(a)*r*.9,.92+.03*(i%2),Math.sin(a)*r*.9]],u=>.015-.008*u,i%4?'#d8343f':'#ff6a5a','cloth',.4,{seg:10,rad:6}))}return[L,1.82]},
  great:()=>{const L=[...grip(-.34,.09,{c:'#3d2a4a',r:.046}),bladeV(1.56,u=>u<.10?.13+.05*u/.10:u<.17?.18-.035*(u-.10)/.07:u<.80?.145+.03*(u-.17)/.63:.175*Math.pow((1-u)/.2,.72),{y0:.15,t:.046,rows:46,c:'#c3cedb',in:'#7f8ea4'}),tubeV([[-.40,.27,0],[-.34,.17,0],[-.16,.115,0],[0,.10,0],[.16,.115,0],[.34,.17,0],[.40,.27,0]],u=>.020+.040*Math.sin(u*Math.PI),GOLD,'gold',.8,{seg:40,rad:14,flat:[1,1.35]}),ball_(.040,-.405,.29,0,GOLD),ball_(.040,.405,.29,0,GOLD)];for(const s of[1,-1]){L.push(gem(.075,0,.15,.052*s,'#e62f4c',[1,1,.6]),mv(ring_(.080,.016,GOLD,'gold',1,{a:8,b:30}),0,.15,.052*s));for(let i=0;i<5;i++)L.push(gem(.030,0,.50+i*.18,.030*s,'#58d8ff',[.8,1.5,.35],0))}return[L,1.78]},
  royal:()=>{const W='#f4f0e2',L=[...grip(-.34,.08,{c:'#7a1f33',r:.046}),bladeV(1.62,u=>(.115+.030*Math.sin(u*9.5-.6))*(u>.80?Math.pow((1-u)/.2,.75):1),{y0:.16,t:.046,rows:56,c:W,edge:'#ffffff',in:'#f0cf6a'}),lat([[.001,-.55],[.05,-.52],[.06,-.47],[.035,-.42]],GOLD,'gold',.6,24)];for(const s of[1,-1]){for(let i=0;i<4;i++)L.push(feather(.40-.06*i,.062,.05*s,.11+.022*i,0,0,s>0?0:Math.PI,s*(-1.30+.28*i),i%2?'#fff6d8':'#ffffff',GOLD));L.push(gem(.085,0,.16,.050*s,'#3f8cff',[1,1.15,.6]),mv(ring_(.092,.018,GOLD,'gold',1,{a:8,b:32}),0,.16,.050*s,0,0,0,[1,1.12,1]));for(let i=0;i<3;i++)L.push(mv(ext(starS(.046,.020),.008,.006,GOLD,'gold'),0,.56+i*.30,.032*s))}for(let i=0;i<5;i++){const x=(i-2)*.052;L.push(lat([[.018,.20],[.020,.24],[.001,.30+.03*(2-Math.abs(i-2))]],GOLD,'gold',1,10),);mv(L[L.length-1],x,0,0)}return[L,1.86]},
  /* 마법사 */
  wand:()=>{const sp=[];for(let i=0;i<=26;i++){const u=i/26,a=u*8.2-1.57,r=.19*(1-.62*u);sp.push([-.19+Math.cos(a+1.57)*r+.19*.0+(0),1.10+Math.sin(a+1.57)*r,.02*Math.sin(u*9)])}const L=[tubeV([[.0,-.56,0],[.02,-.2,.01],[-.02,.2,-.01],[.02,.6,.01],[.0,.94,0],[0,1.10,0]],u=>.046-.006*Math.sin(u*20)*.6,'#8b5e37','wood',.6,{seg:60,rad:14,wob:.25}),tubeV(sp,u=>.046*(1-.62*u),'#8b5e37','wood',.8,{seg:70,rad:12,wob:.22}),wrap(-.24,.06,.050,'#4f8f5a','cloth'),gem(.085,-.185,1.11,0,'#4fe08a',[1,1.15,1]),tubeV([[.04,.1,.03],[-.05,.3,.02],[.03,.5,-.05],[.05,.72,.03],[-.04,.92,.03]],.011,'#5f9a3a','veg',.5,{seg:40,rad:7})];for(const[y,a]of[[.30,2],[.52,.2],[.74,4],[.90,1.4]])L.push(leaf(.13,.05,Math.cos(a)*.045,y,Math.sin(a)*.045,.9,-a+1.57,0));return[L,1.40]},
  candy:()=>{const S_=(u,a)=>Math.sin(u*62+a)>0?'#ff3d5a':'#ffffff',P_=[[0,-.56,0],[0,-.1,0],[0,.4,0],[0,.9,0]];for(let i=0;i<=8;i++){const a=i/8*3.5;P_.push([-.19+Math.cos(a)*.19,1.06+Math.sin(a)*.21,0])}const L=[tubeV(P_,.056,S_,'paint',1,{seg:150,rad:16}),wrap(-.24,.04,.060,'#57c9a8','cloth')];for(const s of[1,-1])L.push(leaf(.24,.085,0,.60,.05,.0,0,s*1.25,'#57d3b0','cloth',.5),leaf(.22,.055,0,.60,.05,.2,0,s*2.5,'#3fb494','cloth',.5));L.push(ball_(.045,0,.60,.06,'#3fb494','cloth',.5),pt(tf(new THREE.CylinderGeometry(.11,.11,.05,40),-.19,1.045,0,1.5708),'#ffe27a','gem'),mv(tubeV(Array.from({length:40},(_,i)=>{const u=i/39,a=u*13;return[Math.cos(a)*.10*(1-u),Math.sin(a)*.10*(1-u),0]}),.010,'#ff7eb0','paint',1,{seg:70,rad:6}),-.19,1.045,.028),mv(tubeV(Array.from({length:40},(_,i)=>{const u=i/39,a=u*13;return[Math.cos(a)*.10*(1-u),Math.sin(a)*.10*(1-u),0]}),.010,'#ff7eb0','paint',1,{seg:70,rad:6}),-.19,1.045,-.028));return[L,1.35]},
  star:()=>{const L=[shaft(-.56,.96,.036,'#7a68d8',{m:'paint',wob:0,gl:.5}),wrap(-.24,.06,.040,'#ffd76a','cloth'),collar(.14,.042),collar(.94,.044),lat([[.036,.92],[.07,1.0],[.05,1.05],[.03,1.07]],GOLD,'gold',.9,24),mv(ext(starS(.24,.115),.05,.030,'#ffd23f','gold'),0,1.27,0),mv(ring_(.30,.014,'#fff0a8','gold',1,{b:60}),0,1.27,0,1.25,0,.35),gem(.060,0,1.26,.062,'#ff7ad0',[1,1,.6]),gem(.060,0,1.26,-.062,'#ff7ad0',[1,1,.6]),lat([[.001,-.64],[.04,-.60],[.05,-.56],[.03,-.53]],GOLD,'gold',.5,20)];for(let i=0;i<5;i++){const a=i*1.256;L.push(mv(ext(starS(.046,.022),.010,.008,i%2?'#8fe3ff':'#ffffff','gem'),Math.cos(a)*.30,1.27+Math.sin(a)*.10,Math.sin(a)*.28,0,a))}for(const s of[1,-1])L.push(tubeV([[0,1.0,0],[.10*s,.90,0],[.13*s,.72,.02],[.09*s,.56,0],[.14*s,.42,.02]],u=>.020*(1-.6*u),'#ff9ad8','cloth',.6,{seg:30,rad:8,flat:[1,2.2]}));return[L,1.42]},
  mush:()=>{const R_='#e04a3a',W='#fff3dd',cap=sculpt([pe(R_,[0,1.20,0],[.27,.17,.27]),pe(R_,[0,1.27,0],[.18,.15,.18]),pe('#ffe9cf',[0,1.09,0],[.235,.045,.235]),...[[.0,1.415,.03,.055],[.15,1.33,.10,.050],[-.16,1.31,.08,.055],[.06,1.28,.215,.045],[-.07,1.33,-.17,.05],[.19,1.27,-.11,.045],[-.21,1.22,-.05,.04],[-.10,1.22,.21,.035]].map(([x,y,z,r])=>pe('#fffdf4',[x*1.10,1.20+(y-1.20)*1.10,z*1.10],[r*1.15,r*.8,r*1.15],{sharp:.012}))],{h:.034,k:.022}),sm=sculpt([pe('#58a8e0',[.15,.62,.02],[.105,.07,.105]),pc(W,[.15,.52,.02],[.15,.62,.02],.030,.034)],{h:.028,k:.015});return[[tubeV([[0,-.56,0],[.03,-.2,0],[-.03,.25,.01],[.03,.66,0],[0,1.10,0]],u=>.046+.014*u,'#c9a87c','wood',.5,{seg:50,rad:14,wob:.18}),wrap(-.24,.06,.050,'#8a5a3a'),pt(cap,null,'paint',1),pt(sm,null,'paint',1),tubeV([[.02,.46,0],[.09,.49,.02],[.15,.53,.02]],.018,'#c9a87c','wood',.5,{seg:10,rad:8}),mv(ring_(.070,.030,'#ffe9cf','cloth',.6,{a:10,b:30}),0,.95,0,1.5708),ball_(.026,.045,.80,.06,'#2a1c1c','gem',0),ball_(.026,-.045,.80,.06,'#2a1c1c','gem',0),ball_(.020,.09,.76,.045,'#ff9ab0','paint',0,[1,.6,.6]),ball_(.020,-.09,.76,.045,'#ff9ab0','paint',0,[1,.6,.6])],1.40]},
  crystal:()=>{const L=[shaft(-.56,.90,.038,'#4b5a86',{m:'steel',wob:.02,gl:.5}),wrap(-.24,.06,.043,'#2f3a5e'),collar(.16,.046),collar(.62,.046),lat([[.038,.84],[.075,.92],[.10,.97],[.06,1.0]],GOLD,'gold',.9,26)];const X=(h,r,x,y,z,rx,rz,c)=>{const a=new THREE.CylinderGeometry(r,r*.82,h*.66,6,4),b=new THREE.ConeGeometry(r,h*.34,6);a.translate(0,h*.33,0);b.translate(0,h*.83,0);for(const g of[a,b]){const q=g.toNonIndexed();q.computeVertexNormals();L.push(pt(tf(q,x,y,z,rx,0,rz),c,'gem',1))}};X(.62,.105,0,.96,0,0,0,'#6fdcff');X(.36,.062,.10,.97,.03,.15,-.42,'#9aeaff');X(.34,.058,-.10,.97,.02,.1,.46,'#57b8ff');X(.28,.050,.02,.97,.11,.55,0,'#c6f5ff');X(.28,.050,-.02,.97,-.11,-.55,0,'#7fd0ff');for(let i=0;i<4;i++){const a=i*1.5708+.78;L.push(tubeV([[Math.cos(a)*.05,.94,Math.sin(a)*.05],[Math.cos(a)*.20,1.02,Math.sin(a)*.20],[Math.cos(a)*.19,1.20,Math.sin(a)*.19],[Math.cos(a)*.125,1.33,Math.sin(a)*.125]],u=>.024*(1-.75*u),GOLD,'gold',.9,{seg:22,rad:9}))}L.push(gem(.05,0,-.60,0,'#6fdcff',[1,1.5,1]));return[L,1.55]},
  moon:()=>{const cr=shp(s=>{s.absarc(0,0,.30,.70,5.58,false);s.absarc(.115,0,.235,5.28,1.0,true)}),L=[shaft(-.58,.98,.038,'#2f2a5c',{m:'paint',wob:0,gl:.5}),wrap(-.24,.06,.043,'#c9b6ff','cloth'),collar(.18,.046,'#dfe3f5'),collar(.94,.048,'#dfe3f5'),lat([[.038,.90],[.066,.98],[.042,1.04],[.06,1.07],[.03,1.09]],'#dfe3f5','steel',.9,26),mv(ext(cr,.05,.026,'#ffe58a','gold'),0,1.36,0,0,0,1.30),gem(.095,.035,1.40,0,'#b79bff',[1,1,1],2),mv(ring_(.155,.009,'#ffffff','gem',1,{a:6,b:44}),.035,1.40,0,1.2,.3,0),lat([[.001,-.68],[.036,-.63],[.05,-.58],[.03,-.55]],'#dfe3f5','steel',.5,20)];for(let i=0;i<11;i++){const a=i*.9,y=.22+i*.065;L.push(mv(ext(starS(.024,.010,4),.006,.005,'#ffe9a0','gem'),Math.cos(a)*.040,y,Math.sin(a)*.040,0,1.5708-a))}for(const s of[1,-1]){L.push(tubeV([[0,1.02,0],[.14*s,.98,0],[.20*s,.86,0]],.008,'#dfe3f5','steel',.8,{seg:16,rad:6}),mv(ext(starS(.052,.024),.012,.009,'#ffe27a','gold'),.20*s,.79,0))}return[L,1.62]},
  /* 궁수: y가 위아래, +z가 쏘는 쪽 */
  sling:()=>[[tubeV([[0,-.42,0],[0,-.15,.01],[0,.18,0],[0,.34,0]],u=>.058-.004*Math.sin(u*14),'#9a6a3c','wood',.5,{seg:30,rad:14,wob:.2}),...[1,-1].map(s=>tubeV([[0,.28,0],[.10*s,.44,.01],[.19*s,.62,.02],[.20*s,.78,.02]],u=>.050-.012*u,'#9a6a3c','wood',1,{seg:26,rad:12,wob:.18})),wrap(-.26,.06,.062,'#3f7fb0','cloth'),wrap(.70,.75,.044,'#c0392b','cloth',.6,.010),...[1,-1].map(s=>mv(wrap(.66,.74,.043,'#c0392b','cloth',.8,.011),.195*s,0,.02)),ball_(.045,0,-.43,0,'#d9b27c','wood',.3,[1,.4,1])].filter((_,i)=>i!==4),1.05,{str:[[.195,.72,.02],[-.195,.72,.02]],z0:-.10,z1:-.62,c:'#c9543a',sr:.014,pouch:1,ny:.72}],
  bow:()=>[[...limbs(.86,.036,'#9a6434','wood',{wob:.10}),wrap(-.14,.14,.056,LT,'leather',.2),...[1,-1].map(s=>mv(wrap(.0,.05,.034,'#c0392b','cloth',.6,.010),0,.50*s-(s<0?.05:0),.030)),ball_(.030,0,.90,-.18,'#d9b27c','bone'),ball_(.030,0,-.90,-.18,'#d9b27c','bone'),leaf(.16,.05,0,.44,.06,.9,.4,0),leaf(.14,.045,0,.46,.06,1.3,-.9,0)].map((p,i)=>i===2?mv(p,0,0,.035):p),.95,{str:[[0,.86,-.225],[0,-.86,-.225]],z0:-.225,z1:-.80,c:'#fff6e0',sr:.007}],
  bonebow:()=>{const W='#fff0d2',pr=[];for(const s of[1,-1]){const Q=LIMB(.90);pr.push(pc(W,[0,.06*s,.05],[0,Q[2][1]*s,Q[2][2]+.02],.040,.036),pc(W,[0,Q[2][1]*s,Q[2][2]+.02],[0,Q[3][1]*s,Q[3][2]],.036,.030),pc(W,[0,Q[3][1]*s,Q[3][2]],[0,Q[4][1]*s,Q[4][2]],.030,.030),pe(W,[.0,Q[2][1]*s,Q[2][2]+.03],[.052,.060,.056]),pe(W,[.045,.93*s,-.215],[.046,.05,.046]),pe(W,[-.045,.93*s,-.215],[.046,.05,.046]),pc(W,[0,.30*s,.09],[0,.37*s,.20],.026,.006),pc(W,[0,.60*s,.02],[0,.69*s,.12],.022,.005))}return[[pt(sculpt(pr,{h:.030,k:.016,noise:.010,nf:9}),null,'bone',1),mv(wrap(-.13,.13,.050,'#7d2f2f','leather',.2),0,0,.05),gem(.045,0,.20,.10,'#ff5a4a',[1,1,1]),gem(.045,0,-.20,.10,'#ff5a4a',[1,1,1])],1.0,{str:[[0,.92,-.235],[0,-.92,-.235]],z0:-.235,z1:-.82,c:'#ffd9c0',sr:.008}]},
  gear:()=>{const cam_=s=>{const g=starS(.105,.082,12),L=[mv(ext(g,.022,.010,GOLD,'gold'),0,.84*s,-.17,0,1.5708),mv(ring_(.050,.012,'#8f9cac','steel',1,{a:8,b:26}),.018,.84*s,-.17,0,1.5708),ball_(.026,0,.84*s,-.17,'#e0384c','gem',1,[1.4,1,1])];return L};return[[...[1,-1].flatMap(s=>[mv(bladeV(.80,u=>.050*(1-.45*u),{pf:PB,t:.028,rows:26,c:'#8fa0b6',edge:'#dbe4ee',in:'#56657c',cz:u=>.04+.07*Math.sin(u*2.2)-.24*u*u}),0,.06*s,0,0,0,s>0?0:Math.PI),...cam_(s)]),pt(tf(new THREE.CylinderGeometry(.050,.050,.26,20,6),0,0,.045),'#39445a','steel',.5),mv(wrap(-.11,.11,.054,'#26262e','leather',.2),0,0,.045),tubeV([[.03,-.16,.10],[.04,-.18,.20],[.04,-.18,.30]],.016,'#56657c','steel',.6,{seg:16,rad:8}),ball_(.038,.04,-.18,.32,'#e0384c','gem')],.95,{str:[[0,.80,-.25],[0,-.80,-.25]],z0:-.25,z1:-.80,c:'#dfe8f2',sr:.008}]},
  heart:()=>{const L=[];for(const s of[1,-1]){L.push(tubeV([[0,0,.0],[0,.12*s,.09],[0,.32*s,.135],[0,.54*s,.08],[0,.70*s,-.06],[0,.78*s,-.20],[0,.88*s,-.27],[0,.92*s,-.20],[0,.87*s,-.155]],u=>.040*(1.2-.75*u),'#ff6fa5','paint',1,{seg:60,rad:12,flat:[1,1.3]}),mv(ext(heartS(.062),.03,.018,'#ff2f6a','gem'),0,.56*s,.13,0,1.5708,0));for(let i=0;i<3;i++)L.push(feather(.30-.06*i,.055,0,(.13+.03*i)*s,.06,1.5708*0,1.5708,s>0?-.5-.28*i:Math.PI+.5+.28*i,'#ffffff','#ffd6e6'))}L.push(wrap(-.10,.10,.048,GOLD,'gold',.5,.011),mv(ext(heartS(.085),.04,.024,'#ff3d78','gem'),0,0,.105,0,1.5708,0));return[L,.95,{str:[[0,.80,-.235],[0,-.80,-.235]],z0:-.235,z1:-.80,c:'#ffc2dc',sr:.008}]},
  wing:()=>{const L=[];for(const s of[1,-1]){L.push(tubeV(LIMB(.98).map(([x,y,z])=>[x,y*s,z]),u=>.046*(1.2-.75*u),GOLD,'gold',1,{seg:50,rad:12,flat:[1,1.3]}));for(let i=0;i<8;i++){const u=.10+i*.105,y=u*.98,z=.06-.30*Math.max(0,u-.35)*Math.max(0,u-.35)*2;L.push(feather(.46-.030*i,.060,0,y*s,z,0,-1.5708,s>0?-.95+.07*i:Math.PI+.95-.07*i,i%2?'#eef6ff':'#ffffff','#bcd8ff'))}L.push(gem(.045,0,.34*s,.10,'#7ad8ff'))}L.push(wrap(-.12,.12,.052,'#fff3cf','leather',.2),gem(.075,0,0,.115,'#4fb8ff',[.7,1.3,.8]));return[L,1.05,{str:[[0,.94,-.235],[0,-.94,-.235]],z0:-.235,z1:-.84,c:'#bfeaff',sr:.008}]},
  /* 닌자: 똑같은 것 두 개를 듦 */
  dagger:()=>[[...grip(-.22,.07,{c:'#26262e'}),pt(tf(new THREE.CylinderGeometry(.095,.095,.022,30),0,.095,0),'#39445a','steel',.6),mv(ring_(.095,.012,GOLD,'gold',.7),0,.095,0,1.5708),bladeV(.78,u=>.056*(u>.72?Math.pow((1-u)/.28,.6):1),{y0:.10,t:.026,pf:P1,rows:30,c:'#c9d4e0',cx:u=>.09*u*u})],.86,{dual:1}],
  carrot2:()=>{const a=WSHAPE.carrot()[0];return[all(a,0,0,0,0,0,0,.70),.96,{dual:1}]},
  kunai:()=>[[mv(ring_(.070,.018,'#56657c','steel',.6),0,-.33,0),...grip(-.25,.10,{c:'#7d2f2f',np:1}),collar(.11,.040,'#8fa0b6'),bladeV(.70,u=>u<.22?.030+.075*u/.22:.105*Math.pow((1-u)/.78,.85),{y0:.13,t:.036,pf:PL,rows:30,c:'#8b98aa',edge:'#eaf1f8'}),tubeV([[.0,-.38,0],[.06,-.48,.02],[.02,-.60,0],[.09,-.70,.02]],u=>.022*(1-.5*u),'#d8343f','cloth',.4,{seg:20,rad:7,flat:[.5,1.8]})],.84,{dual:1}],
  claw:()=>{const L=[mv(wrap(-.07,.07,.052,'#3d2a1c','leather',.2),0,0,0,0,0,1.5708),pt(tf(new THREE.SphereGeometry(.115,28,16,0,6.283,0,1.5708),0,.02,0,0,0,0,[1.5,.75,1.05]),'#6b3f26','leather',.4),mv(ring_(.118,.016,GOLD,'gold',.8),0,.025,0,1.5708,0,0,[1.48,1,1.05])];for(let i=0;i<4;i++){const x=(i-1.5)*.085;L.push(tubeV([[x,.06,0],[x*1.15,.28,.05],[x*1.3,.50,.04],[x*1.35,.70,-.06]],u=>.032*Math.pow(1-u,.7)+.001,'#f1ead8','bone',1,{seg:24,rad:10}),mv(ring_(.034,.010,GOLD,'gold',.8,{a:8,b:20}),x*1.02,.10,.008,1.5708))}return[L,.80,{dual:1}]},
  sickle:()=>[[shaft(-.32,.66,.032,'#4a2f1c'),wrap(-.24,.06,.036,'#26262e'),collar(.64,.040),mv(bladeV(1,u=>.105*Math.pow(Math.sin((.10+.90*(1-u))*1.5708),.9),{pf:P1,t:.022,rows:40,y:u=>.40*Math.sin(u*2.3)+.02,cx:u=>-.36*(1-Math.cos(u*2.3))*.80,c:'#b9c6d6'}),0,.64,0),gem(.036,0,.64,.036,'#9a5cff'),gem(.036,0,.64,-.036,'#9a5cff'),lat([[.001,-.40],[.034,-.37],[.042,-.33],[.03,-.30]],GOLD,'gold',.5,18)],.98,{dual:1}],
  shuri:()=>{const L=[...grip(-.16,.10,{c:'#26262e'}),collar(.12,.040)];for(let i=0;i<4;i++)L.push(mv(bladeV(.34,u=>.088*Math.pow(1-u,.8)*(1+.35*Math.sin(u*3.1)),{pf:P1,t:.026,rows:22,y0:.055,cx:u=>.07*u,c:'#56657c',edge:'#f0f6ff'}),0,.52,0,0,0,i*1.5708));L.push(mv(ring_(.075,.030,GOLD,'gold',1),0,.52,0),gem(.05,0,.52,.0,'#ff3d5a',[1,1,1.3]),bladeV(.14,()=>.026,{y0:.11,t:.02,c:'#8fa0b6'}));return[L,.90,{dual:1}]},
};
// 떨어진 옷: 소매와 단이 있는 도톰한 옷
const CLG={},clGeo=m=>CLG[m]||(CLG[m]=(()=>{const[p,a,b,c,mt]=CSTYLE[m],k=mt>.9?(m==='gold'?'gold':'steel'):'cloth',B_=shp(s=>{s.moveTo(-.17,.34);s.quadraticCurveTo(0,.22,.17,.34);s.lineTo(.30,.30);s.lineTo(.50,.08);s.lineTo(.36,-.04);s.lineTo(.27,.05);s.quadraticCurveTo(.25,-.16,.30,-.38);s.quadraticCurveTo(0,-.45,-.30,-.38);s.quadraticCurveTo(-.25,-.16,-.27,.05);s.lineTo(-.36,-.04);s.lineTo(-.50,.08);s.lineTo(-.30,.30);s.closePath()}),L=[ext(B_,.10,.055,a,k),tubeV([[-.18,.35,.02],[-.09,.27,.07],[0,.25,.08],[.09,.27,.07],[.18,.35,.02]],.034,c,k,1,{seg:20,rad:8}),tubeV([[-.31,-.38,.02],[-.14,-.43,.06],[.14,-.43,.06],[.31,-.38,.02]],.042,c,m==='santa'?'fur':k,1,{seg:20,rad:8})];for(const s of[1,-1])L.push(tubeV([[.50*s,.08,0],[.43*s,.02,.06],[.36*s,-.04,0]],.042,c,m==='santa'?'fur':k,1,{seg:12,rad:8}));
  if(p===1||m==='green')for(const y of[-.26,-.12,.02,.16])L.push(tubeV([[-.27,y,.09],[0,y-.02,.115],[.27,y,.09]],.020,b,k,1,{seg:16,rad:6,flat:[1,1]}));else if(m==='flower')for(const[x,y]of[[-.14,.12],[.12,.02],[-.08,-.18],[.15,-.26]])for(let i=0;i<5;i++)L.push(ball_(.036,x+Math.cos(i*1.257)*.042,y+Math.sin(i*1.257)*.042,.11,i%2?b:'#ffd0dc','cloth',1,[1,1,.5]));else for(const y of[.14,0,-.14,-.28])L.push(ball_(.030,0,y,.115,m==='knit'?'#f4e6d8':b,mt?'gold':'cloth'));
  const g=mergeG(L);g.translate(0,.56,0);return g})());
/* 무기 들기 */
const WG={},wGeo=m=>{const q=WG[m];if(q)return q;const[L,len,o]=WSHAPE[m]();return WG[m]={g:mergeG(L),len,o:o||{}}};
const WP2=new THREE.Group();SC.add(WP2);WP2.visible=false;    // 쌍검의 다른 한 자루
let wLen=1.4,tLen=1.4;const strip=g=>{while(g.children.length){const o=g.children[0];g.remove(o);if(!o.geometry.userData.keep)o.geometry.dispose();o.material.dispose()}};
const strG=new THREE.CylinderGeometry(1,1,1,8,1);strG.translate(0,.5,0);strG.userData.keep=1;
const ARWG={},arwGeo=k=>ARWG[k]||(ARWG[k]=mergeG(k==='stone'?[pt(tf(new THREE.IcosahedronGeometry(.10,2),0,0,.06),'#8d98a5','stone')]:[pt(tf(new THREE.CylinderGeometry(.014,.014,.86,10),0,0,.40,1.5708),k==='heart'?'#fff0f6':k==='gear'?'#56657c':'#b98a52',k==='gear'?'steel':'wood'),...(k==='heart'?[pt(tf(ext(heartS(.075),.02,.014)[0],0,0,.90,-1.5708,0,0),'#ff3d78','gem')]:[mv(bladeV(.18,u=>.046*(1-u),{pf:PL,t:.02,rows:8,c:k==='wing'?'#9adfff':'#dfe7ee',m:k==='wing'?'gem':'steel'}),0,0,.80,1.5708)]),...[0,1,2].map(i=>mv(feather(.20,.038,0,0,0,0,0,0,k==='wing'?'#ffffff':['#e0384c','#ffffff','#ffffff'][i],'#ffe3c0'),.030*Math.cos(i*2.09),.030*Math.sin(i*2.09),.20,-1.5708,0,i*2.09-1.57))]));
function setWeapon(it){
  strip(WPN);strip(WP2);D.armed=!!it;WPN.visible=!!it;WP2.visible=false;D.bw=null;D.dual=D.staff=false;if(!it)return;D.staff=KW[it.m][3]==='mage';
  const q=wGeo(it.m),e=it.el,up=cl(Math.floor(it.up||0),0,10),m=new THREE.Mesh(q.g,gMat({up,el:e==='fire'?'#ff4a10':e==='ice'?'#2a9cff':e==='bolt'?'#ffc21a':''}));tLen=q.len;wLen=Math.max(1.35,q.len);D.wl=q.len;D.wh=WHW[it.m]||.12;m.castShadow=true;WPN.add(m);if(up)upGlow(q.g,up,WPN);
  if(q.o.dual){D.dual=true;const b=new THREE.Mesh(q.g,m.material.clone());b.material.dispose();b.material=gMat({up,el:e==='fire'?'#ff4a10':e==='ice'?'#2a9cff':e==='bolt'?'#ffc21a':''});b.castShadow=true;WP2.add(b);if(up)upGlow(q.g,up,WP2);WP2.visible=true}
  if(q.o.str){const o=q.o,sm=()=>new THREE.MeshStandardMaterial({color:o.c,roughness:.6,emissive:o.c,emissiveIntensity:.25}),a=new THREE.Mesh(strG,sm()),b=new THREE.Mesh(strG,sm()),k=new THREE.Mesh(arwGeo(it.m==='sling'?'stone':it.m),gMat({}));WPN.add(a,b,k);k.castShadow=true;for(const s of[a,b,k])s.userData.glow=1;let pch=null;if(o.pouch){pch=new THREE.Mesh(strG,new THREE.MeshStandardMaterial({color:'#6b3f26',roughness:.8}));pch.userData.glow=1;WPN.add(pch)}D.bw={a,b,k,pch,o,dr:0,ar:0};bowStr(0,0)}
}
const bvA=V(0,0,0),bvB=V(0,0,0),UPY=V(0,1,0);
function bowStr(d,ar){const b=D.bw,o=b.o,ny=o.ny||0,z=gl(o.z0,o.z1,d);bvB.set(0,ny,z);[b.a,b.b].forEach((m,i)=>{bvA.set(...o.str[i]);m.position.copy(bvA);bvA.subVectors(bvB,bvA);const l=bvA.length();m.scale.set(o.sr,l,o.sr);m.quaternion.setFromUnitVectors(UPY,bvA.normalize())});b.k.visible=ar>.02;b.k.position.set(0,ny,z+(o.pouch?0:.02));b.k.scale.setScalar(Math.max(.01,ar));if(b.pch){b.pch.position.set(-.055,ny,z);b.pch.rotation.z=-1.5708;b.pch.scale.set(.045,.11,.022)}}
// 옷: [무늬, 색1, 색2, 단 색, 금속]
const CSTYLE={knit:[0,'#a98a92','#a98a92','#8f717a',0],green:[1,'#6e9c84','#7fae95','#557f69',0],santa:[2,'#c02430','#ffffff','#ffffff',0],armor:[3,'#aeb9c6','#e0b850','#7d8896',1],flower:[4,'#2f4858','#ff8fa0','#f2efe6',0],ninja:[1,'#26262e','#33333d','#c03040',0],royal:[5,'#5a2f9a','#f0c348','#f0c348',.4],gold:[3,'#f0c040','#ffffff','#b8860b',1]};
function setCloth(it){
  CLOTH.visible=!!it;furU.uCloth.value=it?1:0;if(!it)return;const[p,a,b,c,m]=CSTYLE[it.m];clothU.uPat.value=p;clothU.uC1.value.set(a);clothU.uC2.value.set(b);clothU.uC3.value.set(c);clothU.uMetal.value=m}
const HAT=new THREE.Group(),NECK=new THREE.Group();
const furry='#fbf8f2',fluff=(R_,y,r,n=26,k=1)=>Array.from({length:n},(_,i)=>{const a=i/n*6.283;return ball_(r*(.85+.3*Math.abs(Math.sin(i*2.7))),Math.cos(a)*R_,y+.02*Math.sin(i*3.9),Math.sin(a)*R_*k,furry,'fur')});
const HSHAPE={
  santa(){const C=[[0,.04,0],[-.01,.26,0],[-.07,.50,0],[-.20,.68,0],[-.38,.70,0],[-.50,.56,0]];return[tubeV(C,u=>.335*Math.pow(1-u,.85)+.035,'#c9202e','cloth',1,{seg:60,rad:36,wob:.10}),...fluff(.335,.035,.085),ball_(.135,-.52,.50,0,furry,'fur')]},
  crown(){const L=[lat([[.285,.015],[.315,.02],[.322,.05],[.300,.075],[.300,.16],[.318,.185],[.305,.21],[.270,.20],[.265,.03],[.285,.015]],'#f2c23c','gold',1,60,4),ring_(.312,.012,'#fff0b0','gold',1,{a:8,b:80,t:[0,.205,0,1.5708]})];for(let i=0;i<7;i++){const a=i/7*6.283,f=mv(ext(shp(s=>{s.moveTo(-.085,0);s.quadraticCurveTo(-.05,.12,-.012,.19);s.quadraticCurveTo(0,.205,.012,.19);s.quadraticCurveTo(.05,.12,.085,0);s.closePath()}),.012,.011,'#f2c23c','gold'),Math.sin(a)*.296,.19,Math.cos(a)*.296,0,a);L.push(f,ball_(.036,Math.sin(a)*.300,.415,Math.cos(a)*.300,'#fff6dc','paint'),gem(.042,Math.sin(a)*.318,.12,Math.cos(a)*.318,i%3?i%3===1?'#3f9be8':'#3fd08a':'#e2445c'))}L.push(pt(tf(new THREE.SphereGeometry(.275,36,16,0,6.283,0,1.5708),0,.10,0,0,0,0,[1,.72,1]),'#a02238','cloth'));return L},
  helm(){const sh=tf(new THREE.SphereGeometry(.535,56,30,0,6.283,0,1.36),0,-.25,0,0,0,0,[1,1,1.03]),L=[pt(sh,'#aeb9c6','steel'),ring_(.525,.034,GOLD,'gold',1,{a:12,b:80,t:[0,-.14,0,1.5708,0,0,[1,1,1.03]]}),ring_(.515,.012,'#7d8896','steel',1,{a:8,b:80,t:[0,-.075,0,1.5708,0,0,[1,1,1.03]]}),mv(ring_(.547,.022,GOLD,'gold',1,{a:10,b:70}),0,-.25,0,0,1.5708,0,[1,1,1])].slice(0,3);
    const arc=[];for(let i=0;i<=12;i++){const a=-1.15+i/12*2.35;arc.push([0,-.25+Math.cos(a)*.552,Math.sin(a)*.568])}L.push(tubeV(arc,.030,GOLD,'gold',1,{seg:40,rad:10,flat:[1.6,.8]}));for(const s of[1,-1]){const q=[];for(let i=0;i<=8;i++){const a=.15+i/8*1.15;q.push([s*Math.sin(a)*.545,-.25+Math.cos(a)*.545,.02])}L.push(tubeV(q,.016,'#8f9cac','steel',1,{seg:24,rad:8,flat:[1.5,.8]}))}for(let i=0;i<22;i++){const a=i/22*6.283;L.push(ball_(.017,Math.cos(a)*.548,-.14,Math.sin(a)*.560,'#fff0b0'))}
    for(let i=0;i<26;i++){const u=i/25,a=-1.0+u*2.1,y=-.25+Math.cos(a)*.57,z=Math.sin(a)*.585,l=.19+.10*Math.sin(u*3.1);for(const s of[-1,0,1])L.push(mv(bladeV(l,w=>.036*Math.pow(Math.sin(Math.min(1,w*.88+.12)*Math.PI),.6),{pf:PL,t:.014,rows:7,c:i%3?'#d63848':'#ef5560',edge:'#ff8a86',m:'fur'}),s*.014,y,z,a+.25,0,s*-.20))}L.push(gem(.045,0,-.10,.555,'#4fd0ff',[1,1.2,.7]));return L},
  straw(){const L=[lat([[.001,.285],[.14,.283],[.255,.262],[.295,.20],[.315,.10],[.335,.035],[.44,.022],[.56,.012],[.645,.030],[.655,.022],[.56,-.010],[.44,-.002],[.32,.0]],'#e6c477','straw',1,64,4),lat([[.318,.045],[.348,.05],[.342,.085],[.330,.120],[.308,.118]],'#c9483a','cloth',1,48),ring_(.650,.016,'#c9a052','straw',1,{a:8,b:90,t:[0,.026,0,1.5708]})];for(let i=0;i<22;i++){const a=i/22*6.283+.1;L.push(tubeV([[Math.cos(a)*.64,.026,Math.sin(a)*.64],[Math.cos(a+.03)*.69,.03,Math.sin(a+.03)*.69],[Math.cos(a+.05)*.73,.02+.03*Math.sin(i*4),Math.sin(a+.05)*.73]],u=>.007*(1-u*.7),'#d8b45f','straw',1,{seg:5,rad:5}))}for(const s of[1,-1])L.push(leaf(.17,.062,.335,.085,.02,0,1.5708,s*1.4,'#c9483a','cloth',1));for(let i=0;i<6;i++){const a=i*1.047;L.push(ball_(.032,-.20+Math.cos(a)*.040,.105+Math.sin(a)*.040,.285,'#ffffff','paint',1,[1,1,.5]))}L.push(ball_(.026,-.20,.105,.30,'#ffc83a','paint',1,[1,1,.7]));return L},
  party(){const ST2=(u,a)=>Math.sin(u*17-a)>.2?'#ff7eb0':Math.sin(u*17-a)>-.55?'#fff2f8':'#7ad4ff',L=[tubeV([[0,0,0],[0,.2,0],[0,.42,0],[0,.64,0]],u=>.255*(1-u)+.006,ST2,'paint',1,{seg:60,rad:44}),ring_(.250,.014,'#ffe066','gold',1,{a:8,b:60,t:[0,.012,0,1.5708]})];for(let i=0;i<30;i++){const a=i*2.4,b=Math.acos(1-2*(i+.5)/30);L.push(tubeV([[0,.66,0],[Math.sin(b)*Math.cos(a)*.06,.66+Math.cos(b)*.06,Math.sin(b)*Math.sin(a)*.06],[Math.sin(b)*Math.cos(a)*.125,.66+Math.cos(b)*.125,Math.sin(b)*Math.sin(a)*.125]],u=>.022*(1-.7*u),i%2?'#ffe066':'#fff3b0','fur',1,{seg:5,rad:6}))}for(let i=0;i<7;i++){const a=i*2.4,u=.16+(i*.37%.55);L.push(mv(ext(starS(.044,.020),.008,.007,'#ffd23f','gold'),Math.sin(a)*.262*(1-u),.64*u,Math.cos(a)*.262*(1-u),-.36,a))}return L},
  wizard(){const L=[lat([[.30,.05],[.40,.028],[.54,.0],[.635,.022],[.645,.010],[.54,-.022],[.40,.0],[.28,.018]],'#4a3aa8','cloth',1,60,4),tubeV([[0,.01,0],[.01,.22,0],[.0,.44,.01],[-.06,.64,.02],[-.17,.78,.02],[-.30,.80,0]],u=>.335*Math.pow(1-u,.92)+.018,'#5a47c4','cloth',1,{seg:60,rad:36,wob:.09}),lat([[.325,.03],[.352,.035],[.348,.075],[.338,.115],[.308,.115]],'#f2c23c','gold',1,50),ring_(.640,.012,'#f2c23c','gold',1,{a:8,b:90,t:[0,.016,0,1.5708]}),mv(ext(poly([[-.05,-.05],[.05,-.05],[.05,.05],[-.05,.05]]),.012,.012,'#fff0b0','gold'),0,.075,.345),gem(.032,0,.075,.362,'#4fd0ff')];for(let i=0;i<9;i++){const u=.20+(i*.31%.52),a=i*2.1+.4;L.push(mv(ext(i%3?starS(.042,.018):shp(s=>{s.absarc(0,0,.045,.8,5.5,false);s.absarc(.020,0,.034,5.2,1.1,true)}),.006,.006,'#ffe68a','gold'),Math.sin(a)*(.370*Math.pow(1-u*.92,.95)+.012)-.13*u*u,.03+.70*u,Math.cos(a)*(.370*Math.pow(1-u*.92,.95)+.012),-.28,a))}return L},
};
const gearMesh=L=>{const o=new THREE.Mesh(mergeG(L),gMat({side:THREE.DoubleSide}));o.castShadow=true;return o},HG={},NG={};
const gearOf=(C,k,f)=>{const g=C[k]||(C[k]=mergeG(f())),o=new THREE.Mesh(g,gMat({side:THREE.DoubleSide}));o.castShadow=true;return o};
function setHat(it){strip(HAT);if(it)HAT.add(gearOf(HG,it.m,HSHAPE[it.m]))}
const NCOL={bell:['#d63848','#f2c23c'],gem:['#3a4a8a','#4fd0ff'],heart:['#ff9ab8','#ff4f7b'],star:['#4a3aa8','#ffe066'],bone:['#5a3a24','#fff4dd']};
function setNeck(it){strip(NECK);if(it)NECK.add(mkNeck(it))}
function mkNeck(it){return gearOf(NG,it.m,()=>{const[c,g]=NCOL[it.m],L=[ring_(.375,.045,c,it.m==='bone'||it.m==='gem'?'leather':'cloth',1,{a:16,b:90,t:[0,0,0,0,0,0,[1,1.02,1]]})],st=it.m==='bell'||it.m==='bone'?'#fff0d8':'#ffffff';for(const r of[.398,.352])for(let i=0;i<34;i++){const a=i/34*6.283;L.push(pt(tf(new THREE.CapsuleGeometry(.0068,.030,2,5),Math.cos(a)*r,Math.sin(a)*r*1.02,.038,0,0,a),st,'cloth'))}L.push(mv(ring_(.036,.010,GOLD,'gold',1,{a:8,b:24}),0,-.395,.035,0,1.5708));
  if(it.m==='bell')L.push(ball_(.110,0,-.475,.04,g),mv(ring_(.110,.013,'#fff0a8','gold',1,{a:8,b:40}),0,-.475,.04,1.5708),pt(tf(new THREE.CapsuleGeometry(.012,.09,4,10),0,-.545,.115,0,0,1.5708),'#3a2410'),ball_(.024,0,-.515,.138,'#3a2410','paint'));
  else if(it.m==='gem')L.push(gem(.100,0,-.500,.035,g,[1,1.15,.7]),mv(ring_(.108,.016,GOLD,'gold',1,{a:8,b:40}),0,-.500,.035,0,0,0,[1,1.14,1]),...[0,1,2,3].map(i=>ball_(.018,Math.sin(i*1.5708+.785)*.112,-.5+Math.cos(i*1.5708+.785)*.122,.045,'#fff0b0')));
  else if(it.m==='heart')L.push(mv(ext(heartS(.105),.05,.030,g,'gem'),0,-.505,.035),ball_(.022,-.045,-.465,.098,'#ffffff','gem'));
  else if(it.m==='star')L.push(mv(ext(starS(.125,.060),.035,.026,g,'gold'),0,-.510,.035),gem(.034,0,-.508,.085,'#ff7ad0',[1,1,.6]));
  else L.push(pt(tf(sculpt([pc(g,[-.10,0,0],[.10,0,0],.034,.034),...[[-.125,.036],[-.125,-.036],[.125,.036],[.125,-.036]].map(([x,y])=>pe(g,[x,y,0],[.048,.046,.042]))],{h:.018,k:.012}),0,-.475,.04),null,'bone'));return L})}
function gearInit(){
  HAT.position.set(0,HC[1]+.325-BONES.head.a[1],HC[2]-.02-BONES.head.a[2]);HAT.rotation.set(-.10,0,.10);B.head.add(HAT);
  NECK.position.set(0,1.63-BONES.neck.a[1],.71-BONES.neck.a[2]);NECK.rotation.x=-.95;B.neck.add(NECK);
}
/* ========== 16-2. 슬라임 유체: 입자 유체 계산(밀도 압력 + 점성 + 표면장력 + 중력 + 바닥 마찰) ========== */
// 점탄성 유체 입자법: 서로 가까우면 밀어내고(압축되지 않게), 조금 멀면 당기고(뭉침), 속도 차이를 줄이고(점성), 겉넓이를 줄이려 가운데로 모임(표면장력)
const FH=.56;
class Fluid{
  constructor(n){this.n=n;const N=n*3;this.x=new Float32Array(N);this.o=new Float32Array(N);this.v=new Float32Array(N);this.d=new Float32Array(n);this.e=new Float32Array(n);this.c=[0,.4,0];this.st=11;this.gr=8;this.k=300;this.kn=700;this.r0=1.2;this.mu=1.6;this.gone=0;
    for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,a=i*2.39996,r=Math.sqrt(1-y*y)*.36*(i%3?1:.45);this.x.set([Math.cos(a)*r,.50+y*.36,Math.sin(a)*r],3*i)}}
  // ax,az 가고 싶은 쪽, up 위로 뜨는 힘, press 눌림(공격 준비)
  step(dt,ax,az,up,press){
    const{n,x,o,v,d,e}=this,S=2,h=Math.min(dt,.03)/S;if(h<=0)return;
    for(let s=0;s<S;s++){
      let cx=0,cy=0,cz=0;for(let i=0;i<n;i++){cx+=x[3*i];cy+=x[3*i+1];cz+=x[3*i+2]}cx/=n;cy/=n;cz/=n;this.c[0]=cx;this.c[1]=cy;this.c[2]=cz;const T=this.st*(1-this.gone);
      for(let i=0;i<n;i++){const a=3*i,dx=cx-x[a],dy=cy-x[a+1],dz=cz-x[a+2],l=Math.hypot(dx,dy,dz)||1,f=T*Math.min(1,l*1.8)/l*(.35+l);
        v[a]+=h*(dx*f*2.2+ax);v[a+1]+=h*(dy*f*1.5-this.gr+up-press*70*Math.max(0,x[a+1]-.2));v[a+2]+=h*(dz*f*2.2+az)}
      // 점성: 이웃끼리 속도 맞추기
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=3*i,b=3*j,dx=x[b]-x[a],dy=x[b+1]-x[a+1],dz=x[b+2]-x[a+2],r2=dx*dx+dy*dy+dz*dz;if(r2>FH*FH||r2<1e-9)continue;const r=Math.sqrt(r2),q=1-r/FH,u=((v[a]-v[b])*dx+(v[a+1]-v[b+1])*dy+(v[a+2]-v[b+2])*dz)/r;if(u>0){const I=h*q*(this.mu*u+1.2*u*u)*.5/r;v[a]-=I*dx;v[a+1]-=I*dy;v[a+2]-=I*dz;v[b]+=I*dx;v[b+1]+=I*dy;v[b+2]+=I*dz}}
      for(let i=0;i<3*n;i++){o[i]=x[i];x[i]+=v[i]*h}
      // 밀도와 압력(두 번 재서 뭉개지지 않게)
      d.fill(0);e.fill(0);
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=3*i,b=3*j,r2=(x[b]-x[a])**2+(x[b+1]-x[a+1])**2+(x[b+2]-x[a+2])**2;if(r2>FH*FH)continue;const q=1-Math.sqrt(r2)/FH,q2=q*q;d[i]+=q2;d[j]+=q2;e[i]+=q2*q;e[j]+=q2*q}
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=3*i,b=3*j,dx=x[b]-x[a],dy=x[b+1]-x[a+1],dz=x[b+2]-x[a+2],r2=dx*dx+dy*dy+dz*dz;if(r2>FH*FH||r2<1e-9)continue;const r=Math.sqrt(r2),q=1-r/FH,P=this.k*((d[i]+d[j])*.5-this.r0*(1-this.gone*.8)),Q=this.kn*(e[i]+e[j])*.5,D=Math.max(-.02,Math.min(.03,h*h*(P*q+Q*q*q)))*.5/r;
        x[a]-=D*dx;x[a+1]-=D*dy;x[a+2]-=D*dz;x[b]+=D*dx;x[b+1]+=D*dy;x[b+2]+=D*dz}
      // 바닥: 튀지 않고 퍼지며 마찰
      for(let i=0;i<n;i++){const a=3*i;let f=1;if(x[a+1]<.12){x[a+1]=.12;f=.90}for(let k=0;k<3;k++)v[a+k]=Math.max(-9,Math.min(9,(x[a+k]-o[a+k])/h));if(f<1){v[a]*=f;v[a+2]*=f}}
    }
  }
  shift(dx,dz){for(let i=0;i<this.n;i++){this.x[3*i]-=dx;this.x[3*i+2]-=dz}}                     // 몸이 옮겨간 만큼 물은 뒤에 남음(관성)
  kick(ax,ay,az,px,py,pz,r){for(let i=0;i<this.n;i++){const a=3*i,w=Math.exp(-((this.x[a]-px)**2+(this.x[a+1]-py)**2+(this.x[a+2]-pz)**2)/(r*r));this.v[a]+=ax*w;this.v[a+1]+=ay*w;this.v[a+2]+=az*w}}
  hold(k){let cx=this.c[0],cz=this.c[2];for(let i=0;i<this.n;i++){this.x[3*i]-=cx*k;this.x[3*i+2]-=cz*k}}
  size(){let w=0,t=0,lo=9;for(let i=0;i<this.n;i++){const a=3*i;w=Math.max(w,Math.hypot(this.x[a]-this.c[0],this.x[a+2]-this.c[2]));t=Math.max(t,this.x[a+1]);lo=Math.min(lo,this.x[a+1])}return[w,t,lo]}
}
/* 슬라임 표면: 입자들이 만드는 물덩어리 겉면을 그래픽 카드에서 매 프레임 다시 찾음 */
const NBL=20,slimeV=`
uniform vec4 uB[${NBL}];uniform vec3 uCen;uniform float uIso,uT,uRip;uniform vec3 uRipD;varying vec3 vP,vN,vW,vC;varying float vTh;
float fld(vec3 p){float s=0.;for(int i=0;i<${NBL};i++){vec3 d=p-uB[i].xyz;float q=max(0.,1.-dot(d,d)*uB[i].w);s+=q*q*q;}return s;}
vec3 grd(vec3 p){vec3 g=vec3(0.);for(int i=0;i<${NBL};i++){vec3 d=p-uB[i].xyz;float q=max(0.,1.-dot(d,d)*uB[i].w);g-=6.*q*q*uB[i].w*d;}return g;}
void main(){
  vec3 d=normalize(position);float a=1.5,b=0.;for(int i=0;i<16;i++){float s=1.5-float(i+1)*.09;if(fld(uCen+d*s)>uIso){b=s;break;}a=s;}
  for(int i=0;i<5;i++){float m=(a+b)*.5;if(fld(uCen+d*m)>uIso)b=m;else a=m;}
  vec3 p=uCen+d*b,g=grd(p);vec3 n=length(g)>1e-4?normalize(-g):d;
  float w=dot(d,uRipD),rp=sin(acos(clamp(w,-1.,1.))*9.-uT*22.)*uRip+.010*sin(uT*3.1+p.x*7.)*sin(uT*2.3+p.z*8.);     // 표면장력 물결
  p+=n*rp*.07;p.y=max(p.y,.015);if(p.y<.05)n=normalize(mix(vec3(n.x,-.2,n.z),n,p.y/.05));
  vP=p;vC=d;vN=normalize(mat3(modelMatrix)*n);vec4 W=modelMatrix*vec4(p,1.);vW=W.xyz;vTh=b;gl_Position=projectionMatrix*viewMatrix*W;}`,
slimeF=`
uniform vec3 uCol,uCol2,uSun,uSunC,uSky,uGnd,emissive;uniform float uEI,uT,uLava,uAl;varying vec3 vP,vN,vW,vC;varying float vTh;
float hs(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.54);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1)),f.x),f.y),f.z);}
float bub(vec3 p,float k){vec3 q=p*k+vec3(0.,-uT*.35,0.),i=floor(q),f=fract(q)-.5;float h=hs(i);if(h<.72)return 0.;f+=(vec3(hs(i+3.),hs(i+7.),hs(i+11.))-.5)*.5;float r=.12+.16*fract(h*17.),l=length(f);return smoothstep(r,r-.05,l)*(.35+.65*smoothstep(r-.13,r-.02,l));}
void main(){
  vec3 N=normalize(vN),E=normalize(cameraPosition-vW);float nv=max(0.,dot(N,E)),fr=pow(1.-nv,3.);
  float nl=dot(N,uSun),wr=clamp((nl+.6)/1.6,0.,1.);vec3 T=refract(-E,N,.75);                                      // 빛이 안으로 꺾여 들어감
  float th=1.6*vTh*nv;vec3 q=vP+T*.22;float bb=bub(q,5.5)+.7*bub(vP+T*.42,8.),mu=ns(vP*3.+T*1.2+vec3(0.,uT*.12,0.));
  vec3 ab=exp(-(1.-uCol)*th*1.9);vec3 c=mix(uCol2,uCol,clamp(vP.y*1.15+.15*mu,0.,1.));c=c*mix(vec3(1.),ab,.65);
  float tr=pow(max(0.,dot(-uSun,normalize(-E*.6-N*.5))),1.)*(1.-nv*.5);                                              // 뒤에서 비치는 빛
  vec3 am=mix(uGnd,uSky,N.y*.5+.5);vec3 col=c*(uSunC*wr*.95+am*.85)+c*uSunC*tr*.35;
  col+=c*uSunC*.55*pow(max(0.,dot(N,normalize(vec3(-uSun.x,-.35,-uSun.z)))),3.);                                      // 바닥 쪽에 모인 빛
  col=mix(col,vec3(1.),bb*.30);
  if(uLava>.5){float v=ns(vP*4.2+vec3(uT*.25,-uT*.3,0.)),cr=smoothstep(.42,.60,v+.25*ns(vP*11.));col=mix(vec3(2.2,.85,.12)*(1.1+.3*sin(uT*3.+vP.y*6.)),vec3(.13,.05,.04)*(.5+wr),cr*.88);}
  vec3 H1=normalize(E+uSun),rf=reflect(-E,N);float sp=pow(max(0.,dot(N,H1)),260.)*3.+pow(max(0.,dot(N,H1)),30.)*.28,wn=smoothstep(.0,.06,min(.22-abs(rf.x+.42),.18-abs(rf.z-.15)))*step(.45,rf.y);
  col+=uSunC*sp+uSky*mix(.25,1.,rf.y*.5+.5)*fr*.95+wn*.55*uSunC;
  col+=emissive*uEI;gl_FragColor=vec4(col,mix(uAl,1.,max(fr,uLava)));
#include <colorspace_fragment>
}`;
const slimeG=(()=>{const g=new THREE.SphereGeometry(1,44,30);return g})();
function slimeMesh(c,lava){
  const m=new THREE.ShaderMaterial({vertexShader:slimeV,fragmentShader:slimeF,transparent:true,uniforms:{uB:{value:Array.from({length:NBL},()=>new THREE.Vector4(0,0,0,6))},uCen:{value:V(0,.3,0)},uIso:{value:.62},uT:{value:0},uRip:{value:0},uRipD:{value:V(1,0,0)},uCol:{value:new THREE.Color(c)},uCol2:{value:new THREE.Color(c).multiplyScalar(.55)},uSun:furU.uSun,uSunC:furU.uSunC,uSky:furU.uSky,uGnd:furU.uGnd,emissive:{value:new THREE.Color(0)},uEI:{value:0},uLava:{value:lava?1:0},uAl:{value:.86}}});
  m.emissive=m.uniforms.emissive.value;Object.defineProperty(m,'emissiveIntensity',{get(){return m.uniforms.uEI.value},set(v){m.uniforms.uEI.value=v}});
  const o=new THREE.Mesh(slimeG,m);o.frustumCulled=false;o.userData.keep=1;return o}
// 표면 위 한 점 찾기(눈을 물덩어리 겉에 붙이기)
function fluidSurf(f,R,dx,dy,dz,out){const W=1/(R*R),F=s=>{let t=0;const X=f.c[0]+dx*s,Y=f.c[1]+dy*s,Z=f.c[2]+dz*s;for(let i=0;i<f.n;i++){const a=3*i,q=1-((X-f.x[a])**2+(Y-f.x[a+1])**2+(Z-f.x[a+2])**2)*W;if(q>0)t+=q*q*q}return t};let a=1.4,b=0;for(let s=1.3;s>0;s-=.12){if(F(s)>.62){b=s;break}a=s}for(let i=0;i<5;i++){const m=(a+b)/2;if(F(m)>.62)b=m;else a=m}return out.set(f.c[0]+dx*b,f.c[1]+dy*b,f.c[2]+dz*b)}
/* ========== 16-3. 몬스터 조각 도구: 덩어리를 녹여 붙여 매끈한 한 몸으로, 색 번짐·그늘·재질 결까지 ========== */
const ENV=(()=>{const g=new THREE.PMREMGenerator(R),c=canvasTex(256,128,(x,w,h)=>{const l=x.createLinearGradient(0,0,0,h);l.addColorStop(0,'#5fa8e0');l.addColorStop(.42,'#d8edf5');l.addColorStop(.5,'#f4f1e2');l.addColorStop(.54,'#7f9a58');l.addColorStop(1,'#4c6636');x.fillStyle=l;x.fillRect(0,0,w,h);const s=x.createRadialGradient(178,30,2,178,30,30);s.addColorStop(0,'rgba(255,255,255,1)');s.addColorStop(.25,'rgba(255,250,225,.95)');s.addColorStop(1,'rgba(255,245,210,0)');x.fillStyle=s;x.fillRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.7)';x.fillRect(40,22,34,22)});const q=g.fromEquirectangular(c);REVIVE.push(()=>g.fromEquirectangular(c,q));return q.texture})();
let envK=.8;
const pc=(col,a,b,r1,r2,o)=>({t:0,a,b,r1,r2,col,...o}),pe=(col,c,r,o={})=>{const p={t:1,c,r,cz:1,sz:0,col,...o};if(o.rot){const e=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)).elements;p.m=[e[0],e[1],e[2],e[4],e[5],e[6],e[8],e[9],e[10]]}return p};
const pd=(p,x,y,z)=>{if(p.m){const a=x-p.c[0],b=y-p.c[1],c=z-p.c[2],m=p.m;return dist(p,p.c[0]+a*m[0]+b*m[1]+c*m[2],p.c[1]+a*m[3]+b*m[4]+c*m[5],p.c[2]+a*m[6]+b*m[7]+c*m[8])}return dist(p,x,y,z)};
const hn=(x,y,z)=>{const s=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return s-Math.floor(s)},vn=(x,y,z)=>{const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);let u=x-a,v=y-b,w=z-c;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const L=(p,q,t)=>p+(q-p)*t;return L(L(L(hn(a,b,c),hn(a+1,b,c),u),L(hn(a,b+1,c),hn(a+1,b+1,c),u),v),L(L(hn(a,b,c+1),hn(a+1,b,c+1),u),L(hn(a,b+1,c+1),hn(a+1,b+1,c+1),u),v),w)};
const HQ=.85;   // 조각 촘촘함: 작을수록 매끈
function sculpt(L,o={}){
  const h=(o.h||.055)*HQ,K_=o.k||.045,pos=L.filter(p=>!p.neg),neg=L.filter(p=>p.neg),ns=o.noise||0,nf=o.nf||3;
  const F=(x,y,z)=>{let s=0,m=9;for(const p of pos){const d=pd(p,x,y,z);if(d<m)m=d;if(d<.45)s+=Math.exp(-d/K_)}let f=s>0?-K_*Math.log(s):m;if(ns)f+=ns*(vn(x*nf+7,y*nf+3,z*nf+5)-.5);for(const p of neg){const d=-pd(p,x,y,z),k=.03,g=Math.max(0,Math.min(1,.5+.5*(d-f)/k));f=f+(d-f)*g+k*g*(1-g)}return f};
  const lo=[9,9,9],hi=[-9,-9,-9];for(const p of pos){const r=p.t?Math.max(...p.r):Math.max(p.r1,p.r2);for(const c of p.t?[p.c]:[p.a,p.b])for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],c[a]-r-.12);hi[a]=Math.max(hi[a],c[a]+r+.12)}}
  const N=lo.map((l,i)=>Math.ceil((hi[i]-l)/h)+2),S=N[0]*N[1]*N[2],id=(i,j,k)=>i+N[0]*(j+N[1]*k),A=new Float32Array(S);
  for(let k=0;k<N[2];k++)for(let j=0;j<N[1];j++)for(let i=0;i<N[0];i++)A[id(i,j,k)]=F(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h);
  const cell=new Int32Array(S).fill(-1),P=[],T=[],C=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],ED=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(let k=0;k<N[2]-1;k++)for(let j=0;j<N[1]-1;j++)for(let i=0;i<N[0]-1;i++){let n=0,x=0,y=0,z=0,m=0;const f=C.map((c,q)=>{const v=A[id(i+c[0],j+c[1],k+c[2])];if(v<0)m|=1<<q;return v});if(m===0||m===255)continue;for(const[a,b]of ED)if((f[a]<0)!==(f[b]<0)){const t=f[a]/(f[a]-f[b]),p=C[a],q=C[b];x+=p[0]+(q[0]-p[0])*t;y+=p[1]+(q[1]-p[1])*t;z+=p[2]+(q[2]-p[2])*t;n++}cell[id(i,j,k)]=P.length;P.push([lo[0]+(i+x/n)*h,lo[1]+(j+y/n)*h,lo[2]+(k+z/n)*h])}
  const st=[1,N[0],N[0]*N[1]];for(let k=1;k<N[2]-1;k++)for(let j=1;j<N[1]-1;j++)for(let i=1;i<N[0]-1;i++){const q=id(i,j,k);for(let a=0;a<3;a++){const s0=A[q]<0;if(s0===A[q+st[a]]<0)continue;const u=st[(a+1)%3],v=st[(a+2)%3],w=[cell[q],cell[q-u],cell[q-u-v],cell[q-v]];if(w.some(e=>e<0))continue;if(s0)w.reverse();T.push(w[0],w[2],w[1],w[0],w[3],w[2])}}
  const G=(x,y,z,e=.012)=>{const g=[F(x+e,y,z)-F(x-e,y,z),F(x,y+e,z)-F(x,y-e,z),F(x,y,z+e)-F(x,y,z-e)],l=Math.hypot(...g)||1;return g.map(v=>v/l)};
  const cc=new Map(),col=c=>{if(!cc.has(c))cc.set(c,rgb(c));return cc.get(c)},nr=[],co=[],pp=[];
  for(const p of P){let g=G(...p);const f=F(...p);for(let a=0;a<3;a++)p[a]-=g[a]*f*.9;g=G(...p);let w=0,c=[0,0,0];for(const q of pos){const e=Math.exp(-pd(q,...p)/(q.sharp||.03));w+=e;const k=col(q.col);for(let a=0;a<3;a++)c[a]+=k[a]*e}c=c.map(v=>v/(w||1));
    for(const q of neg)if(q.col){const d=pd(q,...p);if(d<.035)c=mix(c,col(q.col),ss(.035,.0,d))}if(o.paint){const r=o.paint(p,g,c);if(r)c=r}
    let ao=0;for(const e of[.07,.16,.32])ao+=cl(F(p[0]+g[0]*e,p[1]+g[1]*e,p[2]+g[2]*e)/e)/3;ao=.42+.58*ao;pp.push(...p);nr.push(...g);co.push(...c.map(v=>v*ao))}
  const g=new THREE.BufferGeometry();g.setIndex(T);[['position',pp],['normal',nr],['color',co]].forEach(([a,b])=>g.setAttribute(a,new THREE.Float32BufferAttribute(b,3)));g.userData.keep=1;return g}
/* 재질: 결(주름·돌·나무·뼈)을 빛에 반응하는 요철로, 가장자리 빛 */
const MK={skin:[9,.010,.10],shell:[14,.004,.05],stone:[5.5,.050,.34],lava:[5.5,.050,.34],wood:[7,.035,.30],bone:[11,.012,.16],scale:[8.5,.020,.12],chitin:[10,.005,.10],metal:[16,.004,.12]};
const mOBC=kind=>s=>{const[f,a,v]=MK[kind],wood=kind==='wood',sc=kind==='scale';
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vO;float hs3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.54);}
float ns3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs3(i),hs3(i+vec3(1,0,0)),f.x),mix(hs3(i+vec3(0,1,0)),hs3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs3(i+vec3(0,0,1)),hs3(i+vec3(1,0,1)),f.x),mix(hs3(i+vec3(0,1,1)),hs3(i+vec3(1)),f.x),f.y),f.z);}
float hgt(vec3 p){${wood?'p.y*=.16;float a=ns3(p*'+f+'.*2.2),b=ns3(p*'+f+'.*5.);return abs(a-.5)*1.7+.35*b;':sc?'vec3 q=p*'+f+',i=floor(q-.5);float m=9.,s=9.;for(int k=0;k<8;k++){vec3 o=i+vec3(float(k&1),float((k>>1)&1),float((k>>2)&1));vec3 c=o+.5+(vec3(hs3(o),hs3(o+5.1),hs3(o+9.7))-.5)*.55;float d=length(q-c);if(d<m){s=m;m=d;}else s=min(s,d);}return smoothstep(.0,.30,s-m)*.75+.25*(1.-m);':'return ns3(p*'+f.toFixed(1)+')*.6+ns3(p*'+(f*2.3).toFixed(1)+')*.28+ns3(p*'+(f*5.1).toFixed(1)+')*.14;'}}`)
   .replace('#include <color_fragment>',`#include <color_fragment>\nfloat hg=hgt(vO);diffuseColor.rgb*=1.+${v.toFixed(3)}*(hg-.5)*2.;`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec2 dh=vec2(dFdx(hg),dFdy(hg))*${a.toFixed(4)};vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2);normal=normalize(abs(dt)*normal-gr);}`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float rm=1.-max(0.,dot(normal,normalize(vViewPosition)));totalEmissiveRadiance+=diffuseColor.rgb*pow(rm,3.)*.55;}'+(kind==='lava'?'{float c1=abs(ns3(vO*2.6)-.5),c2=abs(ns3(vO*4.7+9.)-.5);float cr=max(smoothstep(.055,.0,c1),smoothstep(.035,.0,c2)*.7);totalEmissiveRadiance+=vec3(3.,.85,.12)*cr;}':''))};
const OBC={};for(const k in MK)OBC[k]=mOBC(k);
const mMat=(kind,o={})=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:{skin:.55,shell:.22,stone:.92,lava:.92,wood:.85,bone:.5,scale:.42,chitin:.25,metal:.28}[kind],metalness:kind==='metal'?.85:0,envMap:ENV,envMapIntensity:envK*(kind==='metal'?1.3:.75),...o});m.onBeforeCompile=OBC[kind];m.customProgramCacheKey=()=>'mk'+kind;return m};
const GC={},GB={dl:1e15};const geo=(key,fn)=>{let g=GC[key];if(!g){if(performance.now()>GB.dl)throw GB;g=GC[key]=fn()}g.userData.keep=1;return g};   // GB: 준비할 때 한 프레임에 조금씩만 조각하고 나머지는 다음 프레임으로
const shM=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
const PM=(key,kind,prims,o,mo)=>{const m=new THREE.Mesh(geo(key,()=>sculpt(prims(),o)),mMat(kind,mo));m.castShadow=true;return m};
const sh_=(c,l,s=0)=>{const k=new THREE.Color(c),h={};k.getHSL(h);return'#'+new THREE.Color().setHSL(h.h,cl(h.s+s),cl(h.l+l)).getHexString()};
/* 짧은 털(벌·박쥐·거미): 껍질 여러 겹 */
const fuzzV=`attribute float aL;uniform float uH;varying vec3 vO,vN,vW,vC;varying float vT;void main(){vT=aL;vO=position;vC=color;vec3 p=position+normal*uH*aL+vec3(0.,-uH*.45*aL*aL,0.);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
fuzzF=`uniform sampler2D tS;uniform vec3 uSun,uSunC,uSky,uGnd,emissive;uniform float uEI;varying vec3 vO,vN,vW,vC;varying float vT;void main(){vec3 n=abs(normalize(cross(dFdx(vO),dFdy(vO))));n/=n.x+n.y+n.z;float s=texture2D(tS,vO.zy*2.6).r*n.x+texture2D(tS,vO.xz*2.6).r*n.y+texture2D(tS,vO.xy*2.6).r*n.z;if(vT>0.&&s<.16+vT*.62)discard;vec3 N=normalize(vN),E=normalize(cameraPosition-vW);float w=clamp((dot(N,uSun)+.4)/1.4,0.,1.);vec3 c=vC*(.42+.70*vT)*(.8+.4*s);vec3 col=c*(uSunC*w*1.1+mix(uGnd,uSky,N.y*.5+.5)*.95);col+=(vC+.12)*uSunC*pow(1.-max(0.,dot(N,E)),2.5)*.5;gl_FragColor=vec4(col+emissive*uEI,1.);
#include <colorspace_fragment>
}`;
function fuzz(key,prims,o,len,n=7){const g0=geo('f0'+key,()=>sculpt(prims(),o)),g=geo('f'+key,()=>{const b=g0,i=new THREE.InstancedBufferGeometry();i.setIndex(b.index);for(const k in b.attributes)i.setAttribute(k,b.attributes[k]);i.setAttribute('aL',new THREE.InstancedBufferAttribute(Float32Array.from({length:n+1},(_,k)=>k/n),1));i.instanceCount=n+1;return i});
  const m=new THREE.ShaderMaterial({vertexShader:fuzzV,fragmentShader:fuzzF,vertexColors:true,uniforms:{uH:{value:len},tS:furU.tS||{value:null},uSun:furU.uSun,uSunC:furU.uSunC,uSky:furU.uSky,uGnd:furU.uGnd,emissive:{value:new THREE.Color(0)},uEI:{value:0}}});m.emissive=m.uniforms.emissive.value;Object.defineProperty(m,'emissiveIntensity',{get(){return m.uniforms.uEI.value},set(v){m.uniforms.uEI.value=v}});const q=new THREE.Mesh(g,m);q.frustumCulled=false;const sh=new THREE.Mesh(g0,shM);sh.castShadow=true;q.add(sh);return q}
/* 눈: 홍채와 반짝임이 있는 유리알 */
const eyeT={},eyeTex=c=>eyeT[c]||(eyeT[c]=canvasTex(128,128,x=>{x.fillStyle=c==='dark'?'#0c090c':'#fffdf8';x.fillRect(0,0,128,128);if(c!=='dark'){const g=x.createRadialGradient(64,68,4,64,64,36);g.addColorStop(0,c);g.addColorStop(.75,c);g.addColorStop(1,'#1a1014');x.fillStyle=g;x.beginPath();x.arc(64,64,35,0,7);x.fill();x.fillStyle='#0a0709';x.beginPath();x.arc(64,64,20,0,7);x.fill()}x.fillStyle='#fff';x.beginPath();x.arc(78,48,10,0,7);x.fill();x.fillStyle='rgba(255,255,255,.7)';x.beginPath();x.arc(52,80,5,0,7);x.fill()}));
function eyes(key,list,c,glow){const g=geo('e'+key,()=>{const p=[],n=[],u=[],ix=[];let b=0;for(const[r,x,y,z,ry=0,rx=0,sy=1.08]of list){const s=new THREE.SphereGeometry(r,20,14),P=s.attributes.position,U=s.attributes.uv;for(let i=0;i<P.count;i++)U.setXY(i,.5+P.getX(i)/r*.46,P.getZ(i)<0?.02:.5+P.getY(i)/r*.46);s.scale(1,sy,.72);s.rotateX(rx);s.rotateY(ry);s.translate(x,y,z);p.push(...P.array);n.push(...s.attributes.normal.array);u.push(...U.array);for(const i of s.index.array)ix.push(i+b);b+=P.count}const q=new THREE.BufferGeometry();q.setIndex(ix);q.setAttribute('position',new THREE.Float32BufferAttribute(p,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));return q});
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:eyeTex(c),roughness:.06,envMap:ENV,envMapIntensity:envK,emissive:glow||'#000',emissiveIntensity:glow?1:0,emissiveMap:glow?eyeTex(c):null}));m.material.userData.glow=!!glow;return m}
const G3=()=>new THREE.Group(),at_=(o,x,y,z)=>{o.position.set(x,y,z);return o},flameS=(c='#fff')=>new THREE.Sprite(new THREE.SpriteMaterial({map:FLAME[0].material.map,color:c,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
const wingT=canvasTex(128,128,x=>{const g=x.createLinearGradient(0,0,128,128);g.addColorStop(0,'rgba(235,248,255,.75)');g.addColorStop(1,'rgba(190,225,245,.45)');x.fillStyle=g;x.beginPath();x.ellipse(64,64,60,34,0,0,7);x.fill();x.strokeStyle='rgba(90,120,140,.75)';x.lineWidth=2;for(const[a,b,c,d]of[[4,64,122,64],[20,60,96,38],[20,68,96,92],[50,62,112,48],[50,66,112,82],[70,45,74,84],[92,40,94,88]]){x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke()}x.lineWidth=3;x.beginPath();x.ellipse(64,64,60,34,0,0,7);x.stroke()});
// 박쥐·용 날개막: 뼈대와 얇은 막
const webWing=(key,c,span,o={})=>{const g=geo('w'+key,()=>{const F=[[0,0],[.42,.52],[1.0,.30],[.92,-.18],[.62,-.46],[.26,-.42]],V_=[],I=[],C_=[],c0=rgb(c),c1=rgb(sh_(c,.12));const n=5,rows=8;for(let f=0;f<n;f++){const a=F[f+1],b=F[(f+2)%6===0?5:f+2]||[0,-.22];for(let i=0;i<=rows;i++)for(let j=0;j<=6;j++){const u=i/rows,v=j/6,sag=u*u*.16*Math.sin(v*Math.PI),x=(a[0]+(b[0]-a[0])*v)*u,y=(a[1]+(b[1]-a[1])*v)*u;const l=Math.hypot(x,y)||1;V_.push((x-x/l*sag)*span,(y-y/l*sag)*span,-.06*Math.sin(v*Math.PI)*u*span);const k=Math.sin(v*Math.PI)*.8;C_.push(...mix(c0,c1,k))}const w=7,s=f*(rows+1)*w;for(let i=0;i<rows;i++)for(let j=0;j<6;j++){const p=s+i*w+j;I.push(p,p+1,p+w,p+1,p+w+1,p+w)}}const q=new THREE.BufferGeometry();q.setIndex(I);q.setAttribute('position',new THREE.Float32BufferAttribute(V_,3));q.setAttribute('color',new THREE.Float32BufferAttribute(C_,3));q.computeVertexNormals();return q});
  const m=new THREE.Mesh(g,mMat('skin',{side:THREE.DoubleSide,roughness:.6}));const b=PM('wb'+key,'skin',()=>[[.42,.52],[1.0,.30],[.92,-.18],[.62,-.46],[.26,-.42]].flatMap(([x,y],i)=>i===0?[pc(sh_(c,-.08),[0,0,0],[x*span,y*span,.01],.055*span,.04*span)]:[pc(sh_(c,-.08),i<2?[.42*span,.52*span,.01]:[.05*span,.04*span,0],[x*span,y*span,.0],.032*span,.014*span)]),{h:.05*span,k:.02});const G=G3();G.add(m,b);return G};
/* ========== 16-4. 몬스터 도감 ==========
   hp 체력, at 공격, sp 속도, r 몸 크기, rg 사거리, top 키, eye 눈높이 / heavy 묵직함, dash 돌진, shot 쏘기, amb 숨어 있기, tele 순간이동, fly 떠 있음 */
const swing=(o,a,b,t)=>{o.rotation.x=a+(b-a)*t};
const MON={
  slime:{n:'말랑 슬라임',hp:26,at:7,ex:8,sp:2.4,r:.74,rg:1.3,top:1.2,eye:.6,fluid:1,c:['#58d66a','#52c3f0','#a679ee','#ff7a3a'],
    mk(c,l){const g=G3(),b=G3(),f=new Fluid(NBL),q=slimeMesh(c,l),e=eyes('slime',[[.095,-.16,0,0,-.18],[.095,.16,0,0,.18]],l?'#ff5a1a':sh_(c,-.28,.1),l?'#401000':null),mo=new THREE.Mesh(geo('smouth',()=>{const s=new THREE.SphereGeometry(.05,14,10);s.scale(1.5,.8,.4);return s}),new THREE.MeshStandardMaterial({color:'#3a1420',roughness:.2,envMap:ENV,envMapIntensity:envK}));b.add(q,e,mo);g.add(b);const U=q.material.uniforms,v=V(0,0,0),RB=.60;let px=null,pz=0,ph=Math.random(),rip=0;
      return{g,b,f,slime:c,
        hitFx(a,k,yaw){const s=Math.sin(a),z=Math.cos(a);f.kick(s*6.5*k,1.6,z*6.5*k,-s*.4,.45,-z*.4,.55);rip=1;U.uRipD.value.set(-s,.2,-z)},
        an(t,m,dt=1/60){
          const K=m.k||1;if(px===null){px=m.x;pz=m.z}const dx=(m.x-px)/K,dz=(m.z-pz)/K;px=m.x;pz=m.z;f.shift(cl(dx,-.12,.12)*.55,cl(dz,-.12,.12)*.55);
          ph+=dt*(m.boss?.95:1.35)*(m.mv>.2?1:0);let up=0,pr=m.wind*.9;if(m.mv>.2&&m.st==='go'){const u=ph%1;if(u<.22)pr=Math.max(pr,.8);else if(!m.hop){m.hop=1;for(let i=0;i<f.n;i++)f.v[3*i+1]+=3.1+f.x[3*i+1]*1.2}if(u<.2&&m.hop){m.hop=0;if(!m.boss||Math.random()<.9)goo(m,.5)}}
          if(m.st==='hit'&&m.did&&!m.burstd){m.burstd=1;const s=Math.sin(m.yaw),z=Math.cos(m.yaw);for(let i=0;i<f.n;i++){const w=1+f.x[3*i+1];f.v[3*i]+=s*4.2*w;f.v[3*i+2]+=z*4.2*w;f.v[3*i+1]+=2.2}}else if(m.st!=='hit')m.burstd=0;
          if(m.st==='die'&&!f.gone){f.gone=1;for(let i=0;i<f.n;i++){const a=3*i;f.v[a]+=(f.x[a]-f.c[0])*4.5;f.v[a+1]+=.6;f.v[a+2]+=(f.x[a+2]-f.c[2])*4.5}}
          f.step(dt,0,0,0,pr);if(!f.gone)f.hold(damp(m.st==='hit'?2:7,dt));rip*=1-damp(3.2,dt);
          for(let i=0;i<NBL;i++){const a=3*i;U.uB.value[i].set(f.x[a],f.x[a+1],f.x[a+2],1/(RB*RB))}U.uCen.value.set(f.c[0],f.c[1],f.c[2]);U.uT.value=t;U.uRip.value=rip;
          b.rotation.y=-m.g.rotation.y;const Y=m.yaw,cy=Math.cos(Y),sy=Math.sin(Y),st=cl((f.size()[1]-.5)*1.2,-.3,.5);fluidSurf(f,RB,sy*.93,.30+.1*st,cy*.93,v);e.position.set(v.x-sy*.035,v.y,v.z-cy*.035);e.rotation.y=Y;e.scale.set(1+.1*m.wind,Math.max(.12,(1+st*.35)*(m.stun>.3?.35:1)*(((t*.37+ph*0)%3.1)<.1?.15:1)),1);fluidSurf(f,RB,sy*.99,-.02,cy*.99,v);mo.position.set(v.x-sy*.012,v.y,v.z-cy*.012);mo.rotation.y=Y;const o=1+m.wind*1.4+m.str*1.8;mo.scale.set(1,o,1);e.visible=mo.visible=!f.gone;U.uAl.value=.86;if(f.gone){U.uIso.value=.62+m.tm*9;q.visible=m.tm<.035}}}}},
  mush:{n:'버섯돌이',hp:36,at:9,ex:11,sp:2.0,r:.6,rg:1.3,top:1.5,eye:.62,c:['#e0483c','#d765ac','#6f62e0','#ff8126'],
    mk(c){const g=G3(),b=G3(),body=PM('mushb','skin',()=>[pe('#f7e9d0',[0,.42,0],[.33,.36,.31]),pe('#fdf4e2',[0,.30,.10],[.27,.22,.24]),pe('#f3dcb8',[0,.70,0],[.26,.16,.25]),pe('#f2a79a',[-.21,.40,.23],[.055,.035,.04]),pe('#f2a79a',[.21,.40,.23],[.055,.035,.04]),pe('#5a2a2a',[0,.40,.34],[.07,.045,.09],{neg:1})],{h:.05}),
        cap=PM('mushc'+c,'shell',()=>{const L=[pe(c,[0,.10,0],[.70,.44,.70]),pe('#f8ecd6',[0,-.20,0],[.60,.30,.60],{neg:1,col:'#f3e2c4'})];for(let i=0;i<11;i++){const a=i*2.4,r=i?.16+.045*i:.0,y=Math.sqrt(Math.max(0,1-(r/.70)**2))*.44+.10,s=.115-.004*i;L.push(pe('#fffaf0',[Math.cos(a)*r,y-.02,Math.sin(a)*r],[s,s*.55,s],{sharp:.012}))}return L},{h:.05,k:.028,paint:(p,n,k)=>n[1]<-.25&&Math.hypot(p[0],p[2])<.66?mix(rgb('#f7ead2'),rgb('#d9bd92'),.5+.5*Math.sin(Math.atan2(p[2],p[0])*34)):null}),
        e=eyes('mush',[[.075,-.125,0,.265,-.25],[.075,.125,0,.265,.25]],'dark'),ft=[-1,1].map(s=>at_(PM('mushf','skin',()=>[pe('#b9794a',[0,.09,.05],[.13,.10,.18])],{h:.045}),s*.16,0,0)),ar=[-1,1].map(s=>at_(PM('musha'+s,'skin',()=>[pc('#f7e9d0',[0,0,0],[s*.17,-.13,.05],.055,.07)],{h:.04}),s*.29,.50,.04));
      cap.position.y=.80;e.position.y=.52;b.add(body,cap,e,...ar);g.add(b,...ft);
      return{g,b,lid:cap,an(t,m){const w=Math.sin(t*9)*m.mv,q=1+.05*Math.sin(t*3);b.rotation.z=w*.12;b.rotation.x=m.wind*-.42+m.str*.9;b.position.y=Math.abs(w)*.05;cap.scale.set(1/q+m.wind*.10,q-m.wind*.22+m.str*.2,1/q+m.wind*.10);cap.rotation.z=-w*.10;cap.rotation.x=-.06+.04*Math.sin(t*2.2);ft[0].position.y=Math.max(0,w)*.18;ft[1].position.y=Math.max(0,-w)*.18;ft[0].position.z=Math.cos(t*9)*.10*m.mv;ft[1].position.z=-ft[0].position.z;ar[0].rotation.z=-.5*m.wind-w*.4;ar[1].rotation.z=.5*m.wind-w*.4;e.scale.y=(t*.31%2.7)<.09?.12:1}}}},
  bee:{n:'붕붕 벌',hp:24,at:9,ex:11,sp:3.3,r:.52,rg:3.0,fly:1,dash:12,top:2.35,eye:1.6,c:['#ffc62e','#ff9f3a','#c8e04a','#ff6a3a'],
    mk(c){const g=G3(),b=G3(),k='#2b1d16',bd=fuzz('bee'+c,()=>[pe(c,[0,.02,-.22],[.30,.29,.42]),pe(c,[0,.05,.14],[.25,.24,.24])],{h:.05,paint:(p,n)=>{const z=p[2];const s=Math.max(ss(.035,.02,Math.abs(z+.12)),ss(.05,.03,Math.abs(z+.36)),ss(-.52,-.57,z));return s>0?mix(rgb(c),rgb(k),s):null}},.075),
        hd=PM('beeh'+c,'shell',()=>[pe(sh_(c,.05),[0,.06,.42],[.215,.20,.18]),pc(k,[-.07,.22,.44],[-.15,.42,.56],.018,.014),pc(k,[.07,.22,.44],[.15,.42,.56],.018,.014),pe(k,[-.155,.43,.565],[.035,.035,.035]),pe(k,[.155,.43,.565],[.035,.035,.035]),pe('#5a2320',[0,-.045,.60],[.05,.025,.04],{neg:1})],{h:.035,k:.02}),
        e=eyes('bee',[[.095,-.115,.09,.50,-.45],[.095,.115,.09,.50,.45]],'dark'),st=PM('bees','chitin',()=>[pc('#3a2a24',[0,-.02,-.62],[0,-.06,-.90],.055,.006)],{h:.03}),lg=PM('beel','chitin',()=>[-1,1].flatMap(s=>[0,1,2].map(i=>pc(k,[s*.12,-.16,.18-i*.14],[s*.17,-.34,.12-i*.15],.028,.018))),{h:.035,k:.015}),
        W=[-1,1].map(s=>{const o=new THREE.Mesh(geo('beew',()=>{const q=new THREE.PlaneGeometry(.80,.46);q.translate(.40,0,0);q.rotateX(-1.5708);return q}),new THREE.MeshStandardMaterial({map:wingT,transparent:true,side:THREE.DoubleSide,depthWrite:false,roughness:.2,envMap:ENV,envMapIntensity:envK}));o.position.set(s*.10,.27,.02);return o});
      b.add(bd,hd,e,st,lg,...W);g.add(b);
      return{g,b,an(t,m){const f=Math.sin(t*58)*.75;W[0].rotation.set(0,Math.PI-.35,-f-.25);W[1].rotation.set(0,.35,f+.25);b.position.y=1.45+Math.sin(t*3.2)*.14+m.wind*.35-m.str*(m.boss?.12:.65);b.position.x=Math.sin(t*2.1)*.08;b.rotation.x=.10*m.mv+(m.wind*-.9+m.str*-1.2)*(m.boss?.45:1);b.rotation.z=Math.sin(t*2.1)*.12}}}},
  bat:{n:'그늘 박쥐',hp:22,at:8,ex:10,sp:3.5,r:.5,rg:1.2,fly:1,top:2.35,eye:1.55,c:['#7a5aa8','#6a62b0','#54407e','#9a3442'],
    mk(c){const g=G3(),b=G3(),bd=fuzz('bat'+c,()=>[pe(c,[0,0,0],[.33,.33,.30]),pe(sh_(c,.16),[0,-.10,.13],[.22,.20,.20]),pe(sh_(c,.10),[0,-.02,.24],[.13,.09,.09])],{h:.045},.085),ea=PM('batr'+c,'skin',()=>[-1,1].flatMap(s=>[pe(c,[s*.21,.38,-.02],[.115,.24,.055],{rot:[0,0,-s*.28]}),pe('#f0a6b4',[s*.215,.37,.045],[.07,.17,.04],{neg:1,rot:[0,0,-s*.28]})]),{h:.035,k:.02}),
        fc=PM('batf','shell',()=>[pe('#f3a2ae',[0,-.005,.415],[.058,.042,.04]),pc('#ffffff',[-.06,-.11,.375],[-.06,-.215,.395],.028,.006),pc('#ffffff',[.06,-.11,.375],[.06,-.215,.395],.028,.006)],{h:.022,k:.01}),e=eyes('bat',[[.098,-.13,.105,.325,-.30],[.098,.13,.105,.325,.30]],'#ffcf3a'),ft=PM('bato'+c,'skin',()=>[-1,1].map(s=>pc(sh_(c,-.08),[s*.10,-.26,0],[s*.10,-.40,.05],.035,.03)),{h:.035}),W=[-1,1].map(s=>{const o=G3(),w=webWing('bat'+c,c,1.05);o.add(w);o.position.set(s*.24,.05,-.05);o.scale.x=s;return o});
      b.add(bd,ea,fc,e,ft,...W);g.add(b);
      return{g,b,an(t,m){const f=Math.sin(t*13),q=m.wind;for(const o of W){const s=o.scale.x;o.rotation.y=s*(-.25-f*.70+q*.5);o.rotation.z=s*(.18+f*.42)}b.position.y=1.42+Math.sin(t*3)*.16-f*.07+q*.4-m.str*.75;b.rotation.x=q*-.5+m.str*.7;e.scale.y=(t*.27%2.3)<.08?.12:1}}}},
  treant:{n:'나무 정령',hp:58,at:13,ex:17,sp:1.7,r:.72,rg:6.5,top:2.15,eye:1.0,shot:{root:1},c:['#8a6240','#7d5238','#5c5a4a','#4a2f26'],
    mk(c,l){const g=G3(),b=G3(),d=sh_(c,-.12),gl_=l?'#ff8a2a':'#c9ff6a',body=PM('trb'+c,'wood',()=>{const L=[pc(c,[0,.35,0],[0,1.30,0],.44,.38),pe(sh_(c,.22),[0,1.52,0],[.36,.10,.36],{sharp:.012}),pe('#2a1810',[-.16,1.02,.40],[.10,.12,.14],{neg:1}),pe('#2a1810',[.16,1.02,.40],[.10,.12,.14],{neg:1}),pe('#2a1810',[0,.70,.42],[.17,.075,.16],{neg:1}),pc(c,[-.28,1.20,.36],[-.05,1.14,.42],.05,.04),pc(c,[.28,1.20,.36],[.05,1.14,.42],.05,.04),pc(d,[.0,.95,.38],[0,.84,.50],.05,.035)];for(let i=0;i<6;i++){const a=i*1.047+.5;L.push(pc(d,[Math.cos(a)*.30,.32,Math.sin(a)*.30],[Math.cos(a)*.62,.06,Math.sin(a)*.62],.13,.06))}return L},{h:.058,noise:.05,nf:7}),
        ey=eyes('tr'+gl_,[[.055,-.16,1.02,.33],[.055,.16,1.02,.33]],gl_,gl_),leafM=c2=>()=>{const L=[pc('#6b8a3a',[0,0,0],[0,.30,0],.03,.02)];for(const[a,r]of[[0,.5],[2.1,.6],[4.2,.45]])L.push(pe(c2,[Math.cos(a)*.13,.36+r*.05,Math.sin(a)*.13],[.17,.04,.09],{rot:[0,-a,.35]}));return L},
        sp=at_(PM('trs'+(l?1:0),'skin',leafM(l?'#d8602a':'#7fc04a'),{h:.035,k:.015}),.02,1.55,0),ar=[-1,1].map(s=>{const o=PM('tra'+s+c,'wood',()=>[pc(c,[0,0,0],[s*.34,-.12,.10],.12,.09),pc(c,[s*.34,-.12,.10],[s*.46,-.52,.22],.10,.12),pc(d,[s*.44,-.52,.22],[s*.36,-.74,.36],.055,.025),pc(d,[s*.47,-.54,.22],[s*.50,-.78,.34],.055,.025),pc(d,[s*.50,-.50,.20],[s*.64,-.70,.28],.05,.022),pc(d,[s*.26,-.04,.05],[s*.42,.24,-.02],.07,.045)],{h:.05,noise:.03,nf:8});o.position.set(s*.38,1.12,.02);return o}),lf=[-1,1].map(s=>{const o=PM('trl'+(l?1:0),'skin',leafM(l?'#e07a2a':'#8fce55'),{h:.035,k:.015});o.scale.setScalar(.8);o.position.set(s*.42,.20,-.02);return o});ar.forEach((a,i)=>a.add(lf[i]));
      b.add(body,ey,sp,...ar);g.add(b);
      return{g,b,an(t,m){const w=Math.sin(t*5.5)*m.mv;b.rotation.z=w*.10;b.position.y=Math.abs(w)*.06;b.rotation.y=w*.12;sp.rotation.z=Math.sin(t*2)*.14-w*.3;ar[0].rotation.x=-w*.6-m.wind*2.5+m.str*.9;ar[1].rotation.x=w*.6-m.wind*2.5+m.str*.9;b.rotation.x=m.wind*-.14+m.str*.28;ey.material.emissiveIntensity=.7+.3*Math.sin(t*4)+m.wind*1.5}}}},
  spider:{n:'거미줄 거미',hp:34,at:10,ex:14,sp:2.9,r:.72,rg:6.8,top:1.35,eye:.55,shot:{kind:'web'},c:['#7c5a3a','#5a3f78','#3f4a66','#6a2a22'],
    mk(c){const g=G3(),b=G3(),k=sh_(c,-.16),y=sh_(c,.22,.15),ab=fuzz('spa'+c,()=>[pe(c,[0,.16,-.52],[.40,.36,.46])],{h:.055,paint:(p,n)=>{const z=p[2]+.52,x=Math.abs(p[0]);const s=n[1]>.1?Math.max(ss(.05,.03,Math.abs(x-.10-.12*Math.cos(z*9)))*ss(.42,.30,Math.abs(z)),ss(.07,.05,Math.hypot(x,z-.05))):0;return s>0?mix(rgb(c),rgb(y),s):null}},.085),hd=fuzz('sph'+c,()=>[pe(k,[0,0,.05],[.27,.21,.28])],{h:.045},.05),
        fg=PM('spf','chitin',()=>[-1,1].flatMap(s=>[pe('#3a2622',[s*.075,-.08,.32],[.06,.07,.07]),pc('#f2e2c8',[s*.07,-.13,.36],[s*.045,-.25,.36],.03,.005)]),{h:.028,k:.015}),e=eyes('sp',[[.082,-.085,.05,.285,-.15],[.082,.085,.05,.285,.15],[.045,-.185,.09,.22,-.6],[.045,.185,.09,.22,.6],[.032,-.06,.165,.235,-.2,-.5],[.032,.06,.165,.235,.2,-.5]],'dark'),
        lg=[];for(const s of[-1,1])for(let i=0;i<4;i++){const o=PM('spl'+s+c,'chitin',()=>[pc(c,[0,0,0],[s*.46,.40,0],.055,.045),pc(k,[s*.46,.40,0],[s*.84,-.46,0],.045,.022),pe(y,[s*.46,.40,0],[.06,.055,.055],{sharp:.012})],{h:.034,k:.018});o.position.set(s*.17,0,.20-i*.13);o.userData.a=s*(-.72+i*.46);o.userData.i=i+(s>0?4:0);lg.push(o)}
      b.position.y=.47;b.add(ab,hd,fg,e,...lg);g.add(b);
      return{g,b,an(t,m){for(const o of lg){const i=o.userData.i,p=t*11+(i%2?0:Math.PI)+(i>3?Math.PI:0),w=m.mv,f=(i%4)===0?m.wind:0;o.rotation.set(0,o.userData.a+Math.cos(p)*.26*w,Math.max(0,Math.sin(p))*.28*w*(i>3?1:-1)+f*.8*(i>3?1:-1))}b.position.y=.47+Math.sin(t*2.6)*.02+m.wind*.10-m.str*.1;b.rotation.x=-m.wind*.38+m.str*.25;ab.rotation.x=.05*Math.sin(t*2.6)+m.wind*.45}}}},
  ghost:{n:'장난꾸러기 유령',hp:30,at:12,ex:16,sp:2.5,r:.55,rg:1.5,fly:1,tele:1,top:2.2,eye:1.35,c:['#e8f1ff','#ffe6f2','#cfe4ff','#ffd9b8'],
    mk(c,l){const g=G3(),b=G3(),bm=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,forceSinglePass:false,uniforms:{uT:{value:0},uC:{value:new THREE.Color(c)},uG:{value:new THREE.Color(l?'#ff8a3a':'#6fb8ff')},uA:{value:.86},uM:{value:0},uSun:furU.uSun,emissive:{value:new THREE.Color(0)},uEI:{value:0}},
        vertexShader:`uniform float uT,uM;varying vec3 vN,vW;varying float vY;void main(){vec3 p=position;float k=clamp((.45-p.y)/1.1,0.,1.);float a=atan(p.z,p.x);p.xz*=1.+k*(.10*sin(a*5.+uT*3.)+.08*sin(a*3.-uT*2.));p.z-=k*k*(.35+.35*uM);p.x+=k*k*.16*sin(uT*2.6+p.y*4.);p.y+=k*.07*sin(a*5.+uT*4.);vY=k;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader:`uniform vec3 uC,uG,uSun,emissive;uniform float uA,uEI,uT;varying vec3 vN,vW;varying float vY;void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vW);if(!gl_FrontFacing)N=-N;float f=pow(1.-max(0.,dot(N,E)),2.2),w=clamp(dot(N,uSun)*.5+.5,0.,1.);vec3 c=uC*(.50+.55*w);c=mix(c,uG,vY*.55);c+=uG*f*.9;gl_FragColor=vec4(c+emissive*uEI,uA*mix(1.,.0,smoothstep(.55,1.,vY))*(.80+.2*f));
#include <colorspace_fragment>
}`});bm.emissive=bm.uniforms.emissive.value;Object.defineProperty(bm,'emissiveIntensity',{get(){return bm.uniforms.uEI.value},set(v){bm.uniforms.uEI.value=v}});
      const body=new THREE.Mesh(geo('gh',()=>{const P=[];for(let i=0;i<=22;i++){const u=i/22,y=.52-u*1.22;P.push(new THREE.Vector2(u<.42?Math.sqrt(Math.max(0,1-(1-u/.42)**2))*.42:.42+.10*(u-.42),y))}return new THREE.LatheGeometry(P.reverse(),40)}),bm),fc=PM('ghf','shell',()=>[pe('#2a2440',[-.15,.14,.355],[.075,.11,.05]),pe('#2a2440',[.15,.14,.355],[.075,.11,.05]),pe('#4a2444',[0,-.055,.40],[.07,.085,.04]),pe('#ff8fa8',[0,-.10,.425],[.05,.045,.03])],{h:.026,k:.01}),gl2=eyes('gh',[[.026,-.13,.19,.395],[.026,.17,.19,.395]],'#ffffff','#ffffff'),ck=PM('ghc','skin',()=>[pe('#ffb3c6',[-.26,.03,.315],[.05,.03,.03]),pe('#ffb3c6',[.26,.03,.315],[.05,.03,.03])],{h:.024}),ar=[-1,1].map(s=>{const o=new THREE.Mesh(geo('gha',()=>{const q=new THREE.SphereGeometry(.115,16,12);q.scale(1,1.45,.9);q.translate(0,-.08,.04);return q}),bm);o.position.set(s*.42,.02,.12);return o});
      b.add(body,fc,gl2,ck,...ar);g.add(b);
      return{g,b,bm,an(t,m){bm.uniforms.uT.value=t;bm.uniforms.uM.value+=(m.mv-bm.uniforms.uM.value)*.1;const a=m.fade??1;bm.uniforms.uA.value=.86*a;fc.visible=ck.visible=gl2.visible=a>.45;b.position.y=1.12+Math.sin(t*2.2)*.12+m.wind*.25-m.str*.35;b.rotation.x=.12*m.mv-m.wind*.25+m.str*.6;b.rotation.z=Math.sin(t*1.6)*.06;for(const[i,o]of ar.entries()){const s=i?1:-1;o.rotation.z=s*(.35+m.wind*1.9);o.rotation.x=-m.wind*.8-m.str*.8+.2*Math.sin(t*3+i)}fc.scale.y=1+m.wind*.25}}}},
  skel:{n:'해골 병사',hp:52,at:12,ex:17,sp:2.3,r:.55,rg:1.9,top:2.2,eye:1.6,c:['#f3ecdb','#f3ecdb','#ece8e0','#f0c9ae'],
    mk(c,l){const g=G3(),b=G3(),d=sh_(c,-.12),glo=l?'#ff7a2a':'#6fe0ff',sk=PM('skh'+c,'bone',()=>[pe(c,[0,.10,-.02],[.34,.32,.35]),pe(c,[0,-.12,.12],[.22,.15,.20]),pe('#2a1c22',[-.13,.06,.29],[.092,.105,.14],{neg:1}),pe('#2a1c22',[.13,.06,.29],[.092,.105,.14],{neg:1}),pe('#2a1c22',[0,-.055,.33],[.035,.055,.08],{neg:1}),pc(c,[-.20,.19,.26],[-.05,.16,.32],.035,.03),pc(c,[.20,.19,.26],[.05,.16,.32],.035,.03),...[-.105,-.035,.035,.105].map(x=>pe('#fffdf4',[x,-.215,.255-Math.abs(x)*.35],[.030,.045,.026],{sharp:.008}))],{h:.036,k:.022}),
        jw=PM('skj'+c,'bone',()=>[pc(c,[-.17,.02,-.02],[-.10,-.10,.20],.045,.045),pc(c,[.17,.02,-.02],[.10,-.10,.20],.045,.045),pc(c,[-.10,-.10,.20],[.10,-.10,.20],.05,.05),...[-.07,0,.07].map(x=>pe('#fffdf4',[x,-.045,.225],[.028,.035,.022],{sharp:.008}))],{h:.034,k:.018}),e=eyes('sk'+glo,[[.040,-.13,.06,.225],[.040,.13,.06,.225]],glo,glo),
        tr=PM('skt'+c,'bone',()=>{const L=[pc(d,[0,.60,-.02],[0,1.26,-.02],.055,.05),pe(c,[0,.62,0],[.18,.075,.12]),pc(c,[-.25,1.18,0],[.25,1.18,0],.045,.045),pc(d,[0,1.14,.15],[0,.92,.16],.035,.03)];for(let i=0;i<4;i++){const y=1.12-i*.095,w=.22-.018*i;for(const s of[-1,1])L.push(pc(c,[0,y+.02,-.06],[s*w,y,-.01],.026,.030),pc(c,[s*w,y,-.01],[s*w*.75,y-.03,.13],.030,.028),pc(c,[s*w*.75,y-.03,.13],[s*.03,y-.035,.165],.028,.024))}return L},{h:.034,k:.014}),
        lb=(k,len)=>()=>[pc(c,[0,0,0],[0,-len*.46,.02],.042,.034),pe(c,[0,-len*.48,.02],[.055,.05,.055]),pc(c,[0,-len*.5,.02],[0,-len,0],.036,.034)],lg=[-1,1].map(s=>at_(PM('skl'+c,'bone',()=>[...lb(0,.52)(),pe(c,[0,-.545,.07],[.075,.045,.13])],{h:.034,k:.018}),s*.12,.58,0)),
        ar=[-1,1].map(s=>at_(PM('ska'+s+c,'bone',()=>[...lb(1,.52)(),pe(c,[0,-.56,.02],[.06,.065,.055])],{h:.034,k:.018}),s*.30,1.18,0)),sw=G3(),bl=new THREE.Mesh(geo('sksw',()=>mergeG([...grip(-.13,.09),tubeV([[-.20,.17,0],[-.10,.12,0],[0,.11,0],[.10,.12,0],[.20,.17,0]],.026,'#c89a3a','gold',1,{seg:18,rad:9}),bladeV(1.05,u=>(.078+.006*Math.sin(u*41)*Math.sin(u*17))*(u>.82?Math.pow((1-u)/.18,.7):1),{y0:.12,t:.03,rows:34,c:'#aeb6bd',edge:'#e3e8ea',in:'#7e858a'})])),gMat({})),
        sd=PM('sksh','wood',()=>[pe('#8a5a34',[0,0,0],[.33,.33,.06]),pe('#d2d8de',[0,0,.05],[.10,.10,.075],{sharp:.01}),...[0,1,2,3,4,5,6,7].map(i=>pe('#d2d8de',[Math.cos(i*.785)*.28,Math.sin(i*.785)*.28,.045],[.03,.03,.03],{sharp:.01}))],{h:.036,k:.016}),cp=PM('skc'+(l?1:0),'skin',()=>[pe(l?'#a8341e':'#5b4a8a',[0,1.22,-.02],[.27,.10,.22]),pe(l?'#a8341e':'#5b4a8a',[0,.95,-.22],[.23,.34,.04])],{h:.045,k:.04});
      bl.castShadow=true;sw.add(bl);sw.rotation.x=1.45;sw.position.set(0,-.56,.03);ar[1].add(sw);sd.position.set(-.03,-.34,.12);sd.rotation.y=-.15;ar[0].add(sd);const H=at_(G3(),0,1.55,.02);jw.position.set(0,-.20,.04);H.add(sk,jw,e);b.add(tr,H,cp,...lg,...ar);g.add(b);
      return{g,b,an(t,m){const w=Math.sin(t*8)*.62*m.mv;lg[0].rotation.x=w;lg[1].rotation.x=-w;ar[0].rotation.x=-.55-m.wind*.3;ar[0].rotation.z=.15;ar[1].rotation.x=-.35-m.wind*2.35+m.str*.30+w*.3;ar[1].rotation.z=-.10-m.wind*.25;b.position.y=Math.abs(w)*.05;b.rotation.y=m.wind*-.35+m.str*.45;H.rotation.set(m.wind*-.18+.03*Math.sin(t*2),-b.rotation.y*.7,.05*Math.sin(t*3.1));jw.rotation.x=.10+.10*Math.max(0,Math.sin(t*7))*m.mv+m.wind*.45;e.material.emissiveIntensity=.9+m.wind*2}}}},
  mimic:{n:'보물상자 괴물',hp:62,at:16,ex:24,sp:3.1,r:.72,rg:1.7,amb:1,top:1.75,eye:1.05,gold:1,c:['#9a5f34','#8a4f3a','#6a4a6e','#7a3a26'],
    mk(c){const g=G3(),b=G3(),d=sh_(c,-.09),B_=(a,h,e,x,y,z,k)=>pe(k,[x,y,z],[a,h,e]),box=new THREE.Mesh(geo('mib'+c,()=>{const L=[],bx=(a,h,e,x,y,z,k)=>{const q=new THREE.BoxGeometry(a,h,e,1,1,1);q.translate(x,y,z);L.push([q,k])};for(let i=0;i<4;i++){bx(1.16,.135,.06,0,.12+i*.142,.40,i%2?c:sh_(c,-.03));bx(1.16,.135,.06,0,.12+i*.142,-.40,c);bx(.06,.135,.76,-.55,.12+i*.142,0,i%2?c:sh_(c,-.03));bx(.06,.135,.76,.55,.12+i*.142,0,c)}bx(1.10,.05,.78,0,.06,0,d);bx(1.02,.02,.70,0,.40,0,'#241018');return merge(L)}),mMat('wood')),
        lid=new THREE.Mesh(geo('mil'+c,()=>{const L=[];for(let i=0;i<7;i++){const a=-1.45+i*.483,q=new THREE.BoxGeometry(1.18,.075,.235);q.rotateX(a);q.translate(0,Math.cos(a)*.36-.02,.40+Math.sin(a)*.42);L.push([q,i%2?c:sh_(c,-.03)])}for(const s of[-1,1]){const h=new THREE.CircleGeometry(.40,18,0,Math.PI);h.scale(1,.88,1);h.rotateY(s*1.5708);h.translate(s*.55,-.03,.40);L.push([h,d]);const h2=h.clone();const ix=h2.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}h2.translate(-s*.03,0,0);L.push([h2,'#241018'])}return merge(L)}),mMat('wood',{side:THREE.DoubleSide})),
        mt=new THREE.Mesh(geo('mim',()=>{const L=[],bx=(a,h,e,x,y,z,k='#e0b04a')=>{const q=new THREE.BoxGeometry(a,h,e);q.translate(x,y,z);L.push([q,k])};for(const x of[-.50,.50]){bx(.13,.60,.09,x,.34,.405);bx(.13,.60,.09,x,.34,-.405);bx(.09,.60,.13,x*1.1,.34,.33);bx(.09,.60,.13,x*1.1,.34,-.33)}bx(1.20,.06,.10,0,.62,.405);bx(1.20,.06,.10,0,.06,.405);for(const x of[-.5,0,.5])for(const y of[.18,.46]){const q=new THREE.SphereGeometry(.028,8,6);q.translate(x,y,.455);if(x)L.push([q,'#f6d98a'])}return merge(L)}),mMat('metal')),
        ml=new THREE.Mesh(geo('mil2',()=>{const L=[];for(const x of[-.50,.50])for(let i=0;i<7;i++){const a=-1.45+i*.483,q=new THREE.BoxGeometry(.13,.09,.24);q.rotateX(a);q.translate(x,Math.cos(a)*.375-.02,.40+Math.sin(a)*.435);L.push([q,'#e0b04a'])}const q=new THREE.BoxGeometry(1.20,.07,.10);q.translate(0,.0,.80);L.push([q,'#e0b04a']);const k=new THREE.CylinderGeometry(.10,.10,.08,18);k.rotateX(1.5708);k.translate(0,-.02,.85);L.push([k,'#f0c860']);return merge(L)}),mMat('metal')),
        tee=(k,up)=>PM('mit'+k,'shell',()=>Array.from({length:9},(_,i)=>{const x=-.48+i*.12,h=i%2?.10:.15;return pc('#fffbee',[x,0,0],[x,up?-h:h,.015],.052,.008)}),{h:.028,k:.008}),t1=at_(tee('d',0),0,.62,.375),t2=at_(tee('u',1),0,-.01,.765),tg=PM('mig','shell',()=>[pc('#e0566e',[0,.0,0],[0,.06,.30],.17,.15),pc('#e0566e',[0,.06,.30],[0,-.10,.62],.15,.12),pe('#a02c46',[0,.13,.30],[.02,.03,.42],{neg:1})],{h:.045,k:.05}),e=eyes('mi',[[.125,-.23,0,0,-.12],[.125,.23,0,0,.12]],'#ffd23a','#3a2400'),coin=new THREE.Mesh(geo('mic',()=>{const L=[];for(let i=0;i<16;i++){const q=new THREE.CylinderGeometry(.075,.075,.022,14);q.rotateX(hn(i,1,2)*1.2-.6);q.rotateZ(hn(i,3,1)*1.2-.6);q.translate((hn(i,5,5)-.5)*.8,.44+hn(i,7,3)*.10,(hn(i,2,9)-.5)*.5);L.push([q,'#ffcf4a'])}return merge(L)}),mMat('metal'));
      const Ld=at_(G3(),0,.66,-.40);Ld.add(lid,ml,t2);tg.position.set(0,.48,.05);e.position.set(0,.70,.12);for(const q of[box,lid,mt,ml])q.castShadow=true;b.add(box,mt,t1,tg,e,coin,Ld);g.add(b);
      return{g,b,lid:Ld,an(t,m){const s=m.sleep?0:1;m.op=(m.op??0)+((s?.55+.18*Math.sin(t*3)+m.wind*.65-m.str*.95:0)-(m.op??0))*(m.str>.3?.5:.14);const o=Math.max(0,m.op);Ld.rotation.x=-o;const v=o>.12;t1.visible=t2.visible=tg.visible=v;e.visible=v;e.position.y=.66+o*.22;tg.scale.z=cl(o*1.5,0,1.2);tg.rotation.x=.15*Math.sin(t*4);tg.rotation.y=.35*Math.sin(t*2.6);const h=Math.abs(Math.sin(t*6))*m.mv*s;b.position.y=h*.38;b.rotation.x=(h-.4)*-.22*m.mv*s-m.wind*.35+m.str*.55;b.rotation.z=Math.sin(t*6)*.06*m.mv}}}},
  golem:{n:'바위 골렘',hp:95,at:17,ex:26,sp:1.35,r:.95,rg:1.9,heavy:1,top:2.75,eye:2.0,c:['#8d948b','#9c8a78','#78809a','#6b5650'],
    mk(c,l){const g=G3(),b=G3(),d=sh_(c,-.09),e_=l?'#ff9a2a':'#7ef0ff',ms=l?null:'#6f9a48',o={h:.085,noise:.17,nf:3.2,k:.03,paint:(p,n,k)=>ms&&n[1]>.55&&vn(p[0]*4,p[1]*4,p[2]*4)>.42?mix(k,rgb(ms),.75):null},RK=(key,L,x={})=>PM('go'+key+c,l?'lava':'stone',L,{...o,...x}),
        body=RK('b',()=>[pe(c,[0,1.42,0],[.78,.56,.56]),pe(d,[0,.98,.02],[.52,.40,.42]),pe(c,[-.62,1.66,0],[.36,.32,.36]),pe(c,[.62,1.66,0],[.36,.32,.36]),pe('#20242a',[0,1.38,.62],[.19,.19,.20],{neg:1})]),hd=RK('h',()=>[pe(c,[0,0,0],[.36,.30,.33]),pc(d,[-.26,.10,.22],[.26,.10,.22],.09,.09),pe(d,[0,-.17,.10],[.27,.13,.25]),pe('#20242a',[-.13,-.01,.31],[.085,.06,.11],{neg:1}),pe('#20242a',[.13,-.01,.31],[.085,.06,.11],{neg:1})],{h:.055,noise:.09,nf:5}),
        ey=eyes('go'+e_,[[.045,-.13,-.01,.25],[.045,.13,-.01,.25]],e_,e_),core=new THREE.Mesh(geo('gcore',()=>{const q=new THREE.SphereGeometry(.16,18,14);q.translate(0,1.38,.44);return q}),new THREE.MeshStandardMaterial({color:'#101418',roughness:.2,emissive:e_,emissiveIntensity:1,userData:{glow:true}})),lg=[-1,1].map(s=>at_(RK('l',()=>[pe(d,[0,-.16,0],[.24,.30,.26]),pe(c,[0,-.50,.05],[.30,.20,.36])],{noise:.11}),s*.36,.70,0)),ar=[-1,1].map(s=>{const q=RK('a'+s,()=>[pe(d,[s*.06,-.26,0],[.21,.32,.22]),pe(c,[s*.12,-.74,.06],[.33,.36,.35]),pe(d,[s*.10,-1.06,.10],[.36,.24,.37])],{noise:.13});q.position.set(s*.86,1.62,0);return q}),H=at_(G3(),0,2.08,.12);H.add(hd,ey);b.add(body,core,H,...lg,...ar);g.add(b);
      return{g,b,an(t,m){const w=Math.sin(t*5)*.45*m.mv;lg[0].rotation.x=w;lg[1].rotation.x=-w;const a=-m.wind*2.7+m.str*.55;ar[0].rotation.x=-w*.6+a;ar[1].rotation.x=w*.6+a;ar[0].rotation.z=-.06-.03*Math.sin(t*2);ar[1].rotation.z=.06+.03*Math.sin(t*2);b.rotation.x=m.str*.26-m.wind*.12;b.rotation.z=w*.12;b.position.y=Math.abs(w)*.1;H.rotation.x=-m.wind*.3+.03*Math.sin(t*1.8);core.material.emissiveIntensity=.8+.3*Math.sin(t*3)+m.wind*2;ey.material.emissiveIntensity=1+m.wind*2}}}},
  imp:{n:'불도깨비',hp:38,at:13,ex:18,sp:2.2,r:.5,rg:7.5,shot:{},top:1.85,eye:.95,c:['#e0503a','#e0503a','#7a4ad0','#ef4a2a'],
    mk(c){const g=G3(),b=G3(),d=sh_(c,-.12),y=sh_(c,.20),body=PM('imb'+c,'skin',()=>[pe(c,[0,.92,0],[.40,.36,.36]),pe(c,[0,.46,0],[.27,.27,.24]),pe(y,[0,.44,.13],[.18,.20,.14]),pe(c,[-.40,.96,-.02],[.16,.07,.05],{rot:[0,0,.45]}),pe(c,[.40,.96,-.02],[.16,.07,.05],{rot:[0,0,-.45]}),pc('#f6dfb0',[-.20,1.18,.05],[-.31,1.42,.02],.085,.05),pc('#f6dfb0',[-.31,1.42,.02],[-.24,1.58,.08],.05,.008),pc('#f6dfb0',[.20,1.18,.05],[.31,1.42,.02],.085,.05),pc('#f6dfb0',[.31,1.42,.02],[.24,1.58,.08],.05,.008),pe('#4a1018',[0,.765,.36],[.15,.045,.12],{neg:1}),pc(d,[-.24,1.08,.30],[-.06,1.01,.36],.035,.03),pc(d,[.24,1.08,.30],[.06,1.01,.36],.035,.03),pc(d,[0,.34,-.20],[0,.22,-.50],.05,.035),pc(d,[0,.22,-.50],[0,.46,-.72],.035,.026),pe(d,[0,.56,-.76],[.10,.10,.03],{rot:[.6,0,.78]})],{h:.046,k:.03}),
        tt=PM('imt','shell',()=>[pc('#fffbee',[-.09,.80,.335],[-.09,.71,.35],.026,.005),pc('#fffbee',[.09,.80,.335],[.09,.71,.35],.026,.005)],{h:.022}),e=eyes('im',[[.085,-.145,0,.285,-.28],[.085,.145,0,.285,.28]],'#ffd23a','#3a1800'),h=[-1,1].map(s=>at_(PM('ima'+s+c,'skin',()=>[pc(c,[0,0,0],[s*.10,-.22,.06],.07,.065),pe(d,[s*.11,-.28,.08],[.085,.085,.085])],{h:.04}),s*.27,.60,.02)),ft=[-1,1].map(s=>at_(PM('imf'+c,'skin',()=>[pc(c,[0,.16,0],[0,.04,.02],.09,.09),pe(d,[0,.045,.07],[.105,.06,.15])],{h:.042}),s*.14,.08,0)),W=[-1,1].map(s=>{const o=webWing('imp'+c,d,.55);o.position.set(s*.12,.66,-.22);o.scale.x=s;return o}),f=flameS(),tf=flameS('#ffb070');f.position.set(0,1.95,.1);tf.position.set(0,.62,-.80);tf.scale.setScalar(.5);
      e.position.y=.93;b.add(body,tt,e,...h,...W,f,tf);g.add(b,...ft);
      return{g,b,an(t,m){const w=Math.sin(t*9)*m.mv;b.position.y=Math.abs(w)*.10;b.rotation.z=w*.08;ft[0].position.set(-.14,.08+Math.max(0,w)*.16,w*.10);ft[1].position.set(.14,.08+Math.max(0,-w)*.16,-w*.10);const u=-m.wind*2.9;h[0].rotation.x=u+w*.6;h[1].rotation.x=u-w*.6;W.forEach((o,i)=>{o.rotation.y=o.scale.x*(.55+.35*Math.sin(t*10+i*.2)*(.4+m.mv))});f.scale.setScalar(.01+(m.sh?m.wind*.9:0));tf.scale.setScalar(.42+.10*Math.sin(t*13));e.scale.y=(t*.33%2.9)<.09?.12:1}}}},
  sala:{n:'불도마뱀',hp:48,at:14,ex:20,sp:2.7,r:.78,rg:4.6,shot:{n:3,spread:.34,sp:7.5},top:1.35,eye:.62,c:['#f08a3a','#e86a4a','#5a7ad0','#e8502a'],
    mk(c){const g=G3(),b=G3(),d=sh_(c,-.14),y=sh_(c,.24),body=PM('sab'+c,'scale',()=>{const L=[pe(c,[0,.42,.05],[.30,.24,.50]),pe(y,[0,.32,.08],[.23,.16,.44]),pe(c,[0,.60,.62],[.27,.21,.28]),pe(c,[0,.53,.86],[.20,.13,.20]),pe(y,[0,.45,.80],[.18,.09,.22]),pc(c,[0,.40,-.40],[0,.30,-.78],.19,.12),pc(c,[0,.30,-.78],[.10,.40,-1.10],.12,.07),pc(c,[.10,.40,-1.10],[.12,.62,-1.24],.07,.035),pe('#4a1410',[0,.485,1.0],[.17,.018,.16],{neg:1}),pe('#3a1410',[-.07,.60,1.03],[.02,.015,.03],{neg:1}),pe('#3a1410',[.07,.60,1.03],[.02,.015,.03],{neg:1}),pc(d,[-.15,.78,.55],[-.24,.96,.40],.05,.012),pc(d,[.15,.78,.55],[.24,.96,.40],.05,.012)];for(let i=0;i<8;i++){const z=.55-i*.19,h=.66-Math.max(0,i-4)*.075-(i===0?-.12:0);L.push(pc('#ffd76a',[0,h-.06,z],[0,h+.14-i*.008,z-.09],.055,.008,{sharp:.015}))}return L},{h:.052,k:.035,paint:(p,n)=>n[1]>.1&&vn(p[0]*7,p[1]*7,p[2]*5)>.64&&p[1]>.35&&Math.abs(p[0])>.04?rgb(d):null}),
        e=eyes('sa',[[.082,-.185,.70,.70,-.75],[.082,.185,.70,.70,.75]],'#ffe04a','#3a1c00'),lg=[];for(const[z,q]of[[.36,0],[-.26,1]])for(const s of[-1,1]){const o=PM('sal'+s+c,'scale',()=>[pc(c,[0,0,0],[s*.20,-.06,.03],.095,.08),pc(c,[s*.20,-.06,.03],[s*.24,-.28,.02],.075,.06),pe(d,[s*.25,-.33,.07],[.085,.04,.12])],{h:.042,k:.025});o.position.set(s*.20,.37,z);o.userData.p=(q?Math.PI:0)+(s>0?Math.PI:0);lg.push(o)}
      const f=flameS(),m2=flameS();f.position.set(.12,.82,-1.26);m2.position.set(0,.55,1.12);b.add(body,e,...lg,f,m2);b.scale.setScalar(.95);g.add(b);
      return{g,b,an(t,m){for(const o of lg){const p=t*10+o.userData.p;o.rotation.set(Math.max(0,Math.sin(p))*.35*m.mv,Math.cos(p)*.45*m.mv,0)}b.rotation.y=Math.sin(t*5)*.10*m.mv;b.rotation.x=-m.wind*.24+m.str*.10;b.position.y=.02*Math.sin(t*2.4)+m.wind*.08;f.scale.setScalar(.75+.14*Math.sin(t*12)+.08*Math.sin(t*29));m2.scale.setScalar(.01+m.wind*1.0+m.str*1.4);e.scale.y=1}}}},
  dragon:{n:'꼬마 드래곤',hp:110,at:18,ex:34,sp:1.8,r:.92,rg:4.8,heavy:1,shot:{n:3,spread:.30,sp:7},top:2.5,eye:1.75,c:['#4fae7a','#c9566a','#5a78d8','#c23a2c'],
    mk(c){const g=G3(),b=G3(),d=sh_(c,-.13),y='#f7dfa4',body=PM('drb'+c,'scale',()=>{const L=[pe(c,[0,.82,-.02],[.46,.56,.42]),pe(y,[0,.78,.20],[.34,.47,.28]),pc(c,[0,1.18,.02],[0,1.48,.10],.28,.24),pc(c,[0,.56,-.30],[0,.24,-.72],.30,.20),pc(c,[0,.24,-.72],[.16,.20,-1.14],.20,.12),pc(c,[.16,.20,-1.14],[.30,.40,-1.42],.12,.05),pe(d,[.33,.50,-1.50],[.13,.13,.035],{rot:[.7,0,.78]})];for(let i=0;i<7;i++){const T=[[1.42,-.14],[1.18,-.30],[.92,-.42],[.66,-.56],[.46,-.78],[.36,-1.0],[.36,-1.2]][i];L.push(pc('#ffd76a',[i>4?.12*(i-4):0,T[0]-.03,T[1]+.03],[i>4?.13*(i-4):0,T[0]+.15-.008*i,T[1]-.13],.07-.004*i,.008,{sharp:.015}))}return L},{h:.062,k:.045,paint:(p,n,k)=>p[2]>.18&&Math.abs(p[0])<.30&&p[1]>.36&&p[1]<1.24&&n[2]>.35?mix(rgb(y),rgb('#dcae62'),ss(.62,.95,Math.abs(Math.sin(p[1]*21)))):null}),
        hd=PM('drh'+c,'scale',()=>[pe(c,[0,.08,0],[.39,.34,.37]),pe(c,[0,-.06,.34],[.27,.20,.28]),pe(y,[0,-.17,.30],[.23,.10,.27]),pe(c,[-.11,.10,.52],[.085,.07,.09]),pe(c,[.11,.10,.52],[.085,.07,.09]),pe('#3a1414',[-.11,.11,.60],[.032,.026,.05],{neg:1}),pe('#3a1414',[.11,.11,.60],[.032,.026,.05],{neg:1}),pe('#5a1a1a',[0,-.125,.60],[.24,.018,.20],{neg:1}),pc(d,[-.33,.27,.20],[-.10,.24,.33],.045,.035),pc(d,[.33,.27,.20],[.10,.24,.33],.045,.035),...[-1,1].flatMap(s=>[pc('#fff0cc',[s*.21,.34,-.10],[s*.33,.62,-.24],.085,.055),pc('#fff0cc',[s*.33,.62,-.24],[s*.30,.86,-.20],.055,.010),pe(c,[s*.40,.10,-.14],[.17,.10,.035],{rot:[0,s*.5,s*.35]})]),pc('#fffbee',[-.15,-.11,.50],[-.15,-.20,.52],.03,.006,{sharp:.01}),pc('#fffbee',[.15,-.11,.50],[.15,-.20,.52],.03,.006,{sharp:.01})],{h:.05,k:.032}),
        e=eyes('dr',[[.108,-.205,.11,.27,-.32],[.108,.205,.11,.27,.32]],'#ffc93a','#3a2000'),ar=[-1,1].map(s=>at_(PM('dra'+s+c,'scale',()=>[pc(c,[0,0,0],[s*.13,-.22,.14],.11,.085),pe(d,[s*.14,-.26,.20],[.10,.09,.10]),...[-1,0,1].map(i=>pc('#fff0cc',[s*.14+i*.055,-.29,.27],[s*.14+i*.06,-.34,.35],.024,.005,{sharp:.01}))],{h:.042,k:.022}),s*.38,1.10,.12)),lg=[-1,1].map(s=>at_(PM('drl'+c,'scale',()=>[pe(c,[0,-.02,0],[.22,.28,.26]),pe(d,[0,-.27,.12],[.19,.10,.26]),...[-1,0,1].map(i=>pc('#fff0cc',[i*.10,-.31,.34],[i*.11,-.335,.43],.034,.008,{sharp:.01}))],{h:.052,k:.03}),s*.33,.37,.02)),W=[-1,1].map(s=>{const o=webWing('dr'+c,d,1.25);o.position.set(s*.20,1.22,-.30);o.scale.x=s;return o}),f=flameS(),H=at_(G3(),0,1.66,.16);H.add(hd,e,f);f.position.set(0,-.06,.80);
      b.add(body,H,...ar,...lg,...W);g.add(b);
      return{g,b,an(t,m){const w=Math.sin(t*6)*m.mv;lg[0].rotation.x=w*.55;lg[1].rotation.x=-w*.55;b.position.y=Math.abs(w)*.07;b.rotation.z=w*.06;ar[0].rotation.x=w*.4-m.wind*.9;ar[1].rotation.x=-w*.4-m.wind*.9;W.forEach(o=>{o.rotation.y=o.scale.x*(.50+.28*Math.sin(t*(m.wind>.1?16:5))-m.wind*.5);o.rotation.z=o.scale.x*(.25+m.wind*.35)});H.rotation.x=-m.wind*.40+m.str*.30+.04*Math.sin(t*2);H.rotation.y=.12*Math.sin(t*1.3);b.rotation.x=-m.wind*.10+m.str*.18;f.scale.setScalar(.01+m.wind*1.1+m.str*1.9);e.scale.y=(t*.29%2.6)<.09?.12:1}}}},
};
const BOSS=[[['slime','왕슬라임','#3fcf62'],['bee','여왕벌','#ffb81e']],[['mush','버섯 대왕','#d8303f'],['spider','거미 여왕','#6a2f86']],[['skel','해골 장군','#f6efdc'],['mimic','황금상자 대왕','#b8862e']],[['dragon','화염 드래곤','#c9321f'],['golem','용암 골렘','#6b5650']]];
/* 점액 방울과 바닥 웅덩이 */
const GOO=[],gooM=c=>new THREE.MeshStandardMaterial({color:c,roughness:.05,transparent:true,opacity:.7,depthWrite:false,envMap:ENV,envMapIntensity:.9}),gooG=new THREE.CircleGeometry(1,28);gooG.rotateX(-1.5708);{const p=gooG.attributes.position;for(let i=1;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),k=1+.16*Math.sin(a*3)+.10*Math.sin(a*5+1);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}}
for(let i=0;i<20;i++){const m=new THREE.Mesh(gooG,gooM('#fff'));m.visible=false;SC.add(m);GOO.push({m,t:9,l:1,r:1})}let gooI=0;
function goo(m,s,x,z){if(!m.slime)return;const q=GOO[gooI++%GOO.length];q.t=0;q.l=m.st==='die'?4.5:1.7;q.r=s*(m.k||1);q.m.material.color.set(m.slime);q.m.visible=true;q.m.position.set(x??m.x,.022+gooI%20*.0012,z??m.z);q.m.rotation.y=Math.random()*6}
const DROP=[],dropG=new THREE.SphereGeometry(1,12,9);for(let i=0;i<44;i++){const m=new THREE.Mesh(dropG,gooM('#fff'));m.material.opacity=.88;m.visible=false;SC.add(m);DROP.push({m,v:V(0,0,0),s:.1,on:false})}let dropI=0;
function droplet(c,x,y,z,vx,vy,vz,s){const d=DROP[dropI++%DROP.length];d.on=d.m.visible=true;d.m.material.color.set(c);d.m.position.set(x,y,z);d.v.set(vx,vy,vz);d.s=s;d.c=c}
function gooStep(dt){for(const q of GOO)if(q.m.visible){q.t+=dt;const u=q.t/q.l;if(u>=1){q.m.visible=false;continue}const s=q.r*Math.min(1,.45+q.t*3.5)*(1-.25*u);q.m.scale.set(s,1,s);q.m.material.opacity=.62*(1-u*u)}
  for(const d of DROP)if(d.on){d.v.y-=15*dt;d.m.position.addScaledVector(d.v,dt);const v=d.v.length(),k=1+Math.min(.9,v*.10);d.m.scale.set(d.s/Math.sqrt(k),d.s/Math.sqrt(k),d.s*k);va.copy(d.m.position).add(d.v);d.m.lookAt(va);if(d.m.position.y<.06){d.on=d.m.visible=false;goo({slime:d.c,k:1,st:'x'},d.s*2.4,d.m.position.x,d.m.position.z)}}}
const gooClear=()=>{for(const q of GOO)q.m.visible=false,q.t=9;for(const d of DROP)d.on=d.m.visible=false};
/* ========== 17. 바오 모험: 성장, 장비, 저장 ========== */
const RAR=[['일반','#efe7d8'],['매직','#7cbcff'],['레어','#ffd84d'],['유니크','#ff86d6'],['전설','#ff9d42']];
const SLOT={w:'무기',c:'옷',h:'모자',n:'목걸이'};
const KIND={                                                // [이름, 모양, 나오는 레벨]
  // [이름, 모양, 나오는 레벨, 직업, 특징]. pw 힘, hs 빠르기, cr 치명타, le 흡혈, sp 터지는 크기, pr 뚫는 수, nb 더 나가는 수, hm 따라가기, sl 느리게, kb 밀치기, st 기절, sd 그림자
  w:[['나뭇가지','stick',1,'',{d:'가볍고 어디서나 주워요'}],['뼈다귀 방망이','bone',1,'',{kb:1,d:'맞은 적이 더 멀리 밀려나요'}],['당근 방망이','carrot',2,'',{hs:1.08,pw:.95,d:'조금 더 빨리 휘둘러요'}],
    ['강철 검','sword',3,'war',{cr:3,d:'균형이 좋고 치명타가 3% 높아요'}],['장작 도끼','axe',4,'war',{pw:1.22,hs:.85,kb:1,d:'느리지만 한 방이 22% 세요'}],['쿵쿵 망치','hammer',6,'war',{pw:1.16,hs:.84,st:.3,d:'때리면 잠깐 기절시켜요'}],['용맹한 창','spear',7,'war',{hs:1.06,pw:.97,d:'길어서 멀리까지 닿아요'}],['용사의 대검','great',9,'war',{pw:1.30,hs:.82,d:'가장 크고 무거워요. 한 방이 30% 세요'}],['왕의 성검','royal',12,'war',{pw:1.05,hs:1.02,cr:5,d:'길고 빠르고 치명타가 5% 높아요'}],
    ['나무 지팡이','wand',1,'mage',{hm:9,d:'마법탄이 적을 끝까지 따라가요'}],['사탕 지팡이','candy',3,'mage',{nb:1,pw:.72,d:'사탕이 둘씩 나가요. 한 알은 조금 약해요'}],['별 지팡이','star',5,'mage',{pr:1,pw:.94,d:'별이 적을 하나 더 뚫고 지나가요'}],['버섯 지팡이','mush',6,'mage',{sp:1.55,d:'버섯이 훨씬 넓게 터져요'}],['수정 지팡이','crystal',9,'mage',{sl:1,cr:4,d:'맞은 적이 느려지고 치명타가 4% 높아요'}],['달빛 지팡이','moon',12,'mage',{pw:1.24,hs:.90,sp:1.25,hm:7,d:'무거운 달이 크게 터져요'}],
    ['새총','sling',1,'arch',{hs:1.15,pw:.88,d:'돌멩이를 아주 빨리 쏴요'}],['나무 활','bow',3,'arch',{cr:3,d:'균형이 좋고 치명타가 3% 높아요'}],['뼈다귀 활','bonebow',5,'arch',{pw:1.20,hs:.87,kb:3,d:'느리지만 세고 멀리 밀쳐요'}],['톱니 활','gear',6,'arch',{nb:1,pw:.74,d:'화살이 둘씩 나가요. 한 발은 조금 약해요'}],['큐피드 활','heart',9,'arch',{hm:6,d:'하트 화살이 적을 따라가요'}],['천사의 활','wing',12,'arch',{pr:3,cr:4,d:'화살이 적을 셋 더 꿰뚫어요'}],
    ['쌍단검','dagger',1,'ninja',{cr:6,d:'치명타가 6% 높아요'}],['당근 쌍검','carrot2',3,'ninja',{hs:1.10,pw:.94,d:'더 빨리 휘둘러요'}],['쿠나이','kunai',5,'ninja',{th:1,d:'평타 단계와 상관없이 수리검이 함께 날아가요'}],['곰 발톱','claw',6,'ninja',{sd:.14,d:'그림자가 더 자주 같이 베어요'}],['쌍낫','sickle',9,'ninja',{le:2,d:'준 피해의 2%만큼 체력을 채워요'}],['폭풍 수리검','shuri',12,'ninja',{th:1,pr:2,bg:1.45,d:'커다란 수리검이 늘 함께 날아가고 더 많이 뚫어요'}]],
  c:[['곰돌이 니트','knit',1],['초록 줄무늬 니트','green',1],['꽃무늬 하네스','flower',2],['산타 옷','santa',3],['닌자 옷','ninja',4],['기사 갑옷','armor',6],['왕실 예복','royal',8],['황금 갑옷','gold',10]],
  h:[['고깔모자','party',1],['밀짚모자','straw',1],['산타 모자','santa',3],['마법사 모자','wizard',4],['기사 투구','helm',6],['왕관','crown',9]],
  n:[['방울 목걸이','bell',1],['하트 목걸이','heart',2],['뼈다귀 목걸이','bone',3],['별 목걸이','star',5],['보석 목걸이','gem',7]]};
const KW={};for(const q of KIND.w)KW[q[1]]=q;const wTr=()=>S.eq.w&&KW[S.eq.w.m]?KW[S.eq.w.m][4]:{};
const EL={fire:['불꽃','#ff6a2a'],ice:['얼음','#58b8ff'],bolt:['번개','#ffd21a']};
const OPT={ap:['공격력','%',4,9],hp:['체력','%',5,11],cr:['치명타','%',2,5],le:['흡혈','%',1,3],hs:['공격 속도','%',4,9],mv:['이동 속도','%',3,7],cd:['재사용 감소','%',3,7]};
/* 전설 재주: 전설 장비마다 하나. s는 바뀌는 스킬 번호(-1은 패링) */
const TRT={spin:{s:0,n:'빨려드는 회오리',d:'회전 베기가 주변 적을 안으로 끌어당겨요'},dash:{s:1,n:'멈추지 않는 돌진',d:'돌진 물기로 쓰러뜨리면 바로 또 쓸 수 있어요'},howl:{s:2,n:'메아리 포효',d:'포효가 잠시 뒤 한 번 더 울려 퍼져요'},gas:{s:5,n:'펑 터지는 방귀',d:'방귀 구름이 끝날 때 펑 터져요. 불붙은 적이 있으면 두 배로 커요'},dig:{s:7,n:'뼈다귀 분수',d:'땅에서 솟은 자리에 뼈다귀 6개가 쏟아져요'},ball:{s:8,n:'쌍둥이 테니스공',d:'테니스공이 하나 더 튀어 나가요'},twist:{s:11,n:'불꽃 회오리',d:'꼬리 회오리에 불이 붙어 적을 태워요'},parry:{s:-1,n:'번개 패링',d:'패링하면 가까운 적 셋에게 번개가 쳐요'}};
const TR=new Set(),trPool=()=>{const a=Object.keys(TRT).filter(k=>TRT[k].s<0||S&&S.sk&&S.sk[TRT[k].s]>0);return a.length?a:['spin','parry']};
const PRE=['','튼튼한','빛나는','영웅의','전설의'];
const rint=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
function makeItem(slot,lv,rar){
  const J=S&&S.job&&S.job!=='war'?S.job:0,ks=KIND[slot].filter(k=>k[2]<=lv+1&&(slot!=='w'||(J?k[3]===J:!k[3]||k[3]==='war'))),k=ks[Math.max(0,ks.length-1-Math.floor(Math.random()*Math.min(4,ks.length)))],p=(4+lv*2.3)*[1,1.25,1.6,2.1,2.8][rar]*(.9+Math.random()*.2);
  const it={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),s:slot,m:k[1],r:rar,lv,o:{}};
  if(slot==='w'){it.at=Math.round(p);if(rar>=2||Math.random()<.12)it.el=pick(['fire','ice','bolt'])}
  if(slot==='c'){it.df=Math.round(p*.55);it.hp=Math.round(p*2.4)}
  if(slot==='h'){it.df=Math.round(p*.3);it.hp=Math.round(p*1.5);it.mp=Math.round(p*.8)}
  if(slot==='n'){it.at=Math.round(p*.28);it.mp=Math.round(p*1.1);it.o.cr=2+rar}
  const ps=Object.keys(OPT);for(let i=0;i<rar;i++){const q=pick(ps);it.o[q]=(it.o[q]||0)+rint(OPT[q][2],OPT[q][3])}
  it.n=[PRE[rar],it.el?EL[it.el][0]:'',k[0]].filter(Boolean).join(' ');if(rar===4)it.u=pick(trPool());return it}
const upK=i=>1+.08*(i.up||0),upCost=i=>Math.round((18+i.lv*12)*(1+(i.up||0)*.7)*[1,1.2,1.5,2,2.6][i.r]),nm=i=>i.n+(i.up?` +${i.up}`:'');
const btr=i=>{const o=S.eq[i.s];return worth(i)>worth(o)*(o&&o.u&&!i.u?1.3:1)};   // 재주가 있는 장비는 훨씬 좋은 것이 나올 때만 바꾸라고 함
const worth=i=>i?upK(i)*(i.u?1.15:1)*((i.at||0)*2.2+(i.df||0)*2+(i.hp||0)*.45+(i.mp||0)*.25)+Object.values(i.o).reduce((a,b)=>a+b,0)*2.4+(i.el?6:0):0,price=i=>Math.round((4+i.lv*2)*[1,1.7,3.5,7,14][i.r]);
const fresh=()=>({v:1,lv:1,ex:0,g:30,pot:3,st:1,top:1,sp:0,ak:0,bx:0,ul:100,sk:[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],job:null,jq:0,sl:[0,1,2,3],eq:{w:{id:'s0',s:'w',m:'stick',r:0,lv:1,at:5,o:{},n:'나뭇가지'},c:null,h:null,n:null},bag:[],fr:{},pal:null,seen:{},bb:{},lg:0,lf:0,pk:null,as:1,lk:{c:[],h:[],n:[]},wr:{},un:0,uf:-1});
let S=store.get('rpg',null);{const f=fresh(),okI=i=>i&&typeof i==='object'&&SLOT[i.s]&&KIND[i.s].some(k=>k[1]===i.m)&&RAR[i.r]&&i.lv>0&&i.o&&typeof i.o==='object'&&(!i.el||EL[i.el]);   // 저장이 깨졌으면 멀쩡한 부분만 살림
  if(!S||S.v!==1||typeof S!=='object')S=f;for(const k of['lv','ex','g','pot','st','top','sp','ul','ak','bx','lg','lf','as'])if(!Number.isFinite(S[k])||S[k]<0)S[k]=f[k];if(S.ul>100)S.ul=100;S.ak=cl(Math.floor(+S.ak)||0,0,4);S.lv=Math.max(1,S.lv|0);S.st=Math.max(1,S.st|0);
  if(!Array.isArray(S.sk))S.sk=[];const JK=['war','mage','arch','ninja'];if(!JK.includes(S.job))S.job=null;S.jq=S.jq?1:0;S.sk=f.sk.map((_,i)=>{const v=Math.floor(+S.sk[i])||0;return i>11?JK[i-12]===S.job?cl(v,1,10):0:cl(v,S.lv>i?1:0,10)});   // 예전 저장은 새 스킬 자리를 채워 줌
  if(!Array.isArray(S.sl)||S.sl.length!==4||new Set(S.sl).size!==4||S.sl.some(v=>!Number.isInteger(v)||v<0||v>15||v>11&&JK[v-12]!==S.job))S.sl=f.sl.slice();if(!S.eq||typeof S.eq!=='object')S.eq=f.eq;for(const k in f.eq)if(!okI(S.eq[k])||S.eq[k].s!==k)S.eq[k]=f.eq[k];S.bag=Array.isArray(S.bag)?S.bag.filter(okI):[];
  S.un=cl(Math.floor(+S.un)||0,0,3);S.uf=Number.isInteger(S.uf)?cl(S.uf,-1,3):-1;
  for(const k of['fr','seen','bb','wr','lk'])if(!S[k]||typeof S[k]!=='object'||Array.isArray(S[k]))S[k]=f[k];
  for(const t in S.fr){const q=S.fr[t];if(!MON[t]||!q||!(q.h>0))delete S.fr[t];else{q.h=Math.min(2,Math.floor(q.h));q.c=cl(Math.floor(+q.c)||0,0,3)}}if(!S.pal||!S.fr[S.pal]||S.fr[S.pal].h<frN(S.pal))S.pal=null;
  S.pk=Array.isArray(S.pk)&&S.pk.length&&S.pk.every(i=>okI(i)&&TRT[i.u])?S.pk:null;for(const k of['c','h','n'])S.lk[k]=Array.isArray(S.lk[k])?[...new Set(S.lk[k].filter(m=>KIND[k].some(q=>q[1]===m)))]:[];for(const k in S.wr)if(S.wr[k]!=='-'&&!(S.lk[k]||[]).includes(S.wr[k]))delete S.wr[k];
  for(const i of[...S.bag,...Object.values(S.eq),...(S.pk||[])])if(i){if(i.r===4&&!TRT[i.u])i.u=pick(trPool());if(i.r<4)delete i.u;if(i.up!=null)i.up=cl(Math.floor(+i.up)||0,0,10);if(i.cm&&!(i.cm in{stick:1,bone:1,carrot:1}))delete i.cm;if(!(S.pk||[]).includes(i))regLook(i)}}
const save=()=>store.set('rpg',S),need=l=>Math.round(38*Math.pow(l,1.55));
const ST={};
function calc(){
  const o={ap:0,hp:0,cr:0,le:0,hs:0,mv:0,cd:0},l=S.lv-1;let at=10+l*2.6,df=2+l*1.1,hp=110+l*19,mp=50+l*6;
  for(const k in S.eq){const i=S.eq[k];if(!i)continue;const u=upK(i);at+=(i.at||0)*u;df+=(i.df||0)*u;hp+=(i.hp||0)*u;mp+=(i.mp||0)*u;for(const q in i.o)o[q]+=i.o[q]}
  Object.assign(ST,{at:at*(1+o.ap/100),df,hp:Math.round(hp*(1+o.hp/100)),mp:Math.round(mp),cr:Math.min(60,6+o.cr),le:Math.min(12,o.le),hs:1+Math.min(60,o.hs)/100,mv:1+Math.min(40,o.mv)/100,cd:1-Math.min(40,o.cd)/100});
  {const w=wTr(),J=S.job;ST.cr=Math.min(65,ST.cr+(w.cr||0)+(J==='arch'?10:J==='ninja'?4:0));ST.le=Math.min(12,ST.le+(w.le||0));ST.hs*=(w.hs||1)*(J==='ninja'?1.10:1);if(J){ST.at*=1+.05*jTier();if(J==='war'){ST.hp=Math.round(ST.hp*1.2);ST.df*=1.2}if(J==='mage'){ST.mp=Math.round(ST.mp*1.4)}if(J==='arch')ST.mv*=1.08}}
  TR.clear();for(const k in S.eq)if(S.eq[k]&&S.eq[k].u)TR.add(S.eq[k].u);P.hp=Math.min(P.hp,ST.hp);P.mp=Math.min(P.mp,ST.mp)}
const dress=()=>{setCloth(lookOf('c'));setHat(lookOf('h'));setNeck(lookOf('n'))};
const wear=()=>{dress();if(rpgOn)setWeapon(S.eq.w);calc()};

/* ========== 18. 스킬 ========== */
const pcs=v=>Math.round(v*100)+'%';
const SK=[
  {n:'회전 베기',k:'spin',mp:10,cd:5,d:l=>`두 발로 서서 빙글빙글 돌며 주변을 ${pcs(.70+l*.14)}씩 여러 번 베어요`},
  {n:'돌진 물기',k:'dash',mp:8,cd:3,d:l=>`무기를 물고 돌진해 지나가는 적에게 ${pcs(2.4+l*.45)} 피해를 줘요`},
  {n:'우렁찬 포효',k:'howl',mp:15,cd:9,d:l=>`크게 짖어 넓게 ${pcs(1.3+l*.30)} 피해를 주고 기절시켜요. 맞은 적은 4초 동안 15% 더 아파해요`},
  {n:'뼈다귀 비',k:'rain',mp:30,cd:18,d:l=>`하늘에서 뼈다귀 ${10+l*2}개가 떨어져 각각 ${pcs(1.15+l*.20)} 피해를 줘요`},
  {n:'물방울 털기',k:'shake',mp:12,cd:7,d:l=>`몸을 부르르 털어 물방울을 세 번 뿌려요. 한 번에 ${pcs(.80+l*.14)} 피해, 젖은 적은 3초 동안 느려지고 번개에 1.5배 아파해요`},
  {n:'방귀 구름',k:'gas',mp:14,cd:10,d:l=>`뿡! 독한 구름이 ${(4.6+l*.12).toFixed(1)}초 동안 적을 따라가며 0.5초마다 ${pcs(.44+l*.08)}씩 괴롭혀요`},
  {n:'꼬리 응원',k:'cheer',mp:18,cd:16,d:l=>`꼬리를 흔들며 힘내요. 체력을 ${pcs(.20+l*.02)} 채우고 8초 동안 공격력이 ${pcs(.2+l*.03)} 올라요`},
  {n:'땅굴 기습',k:'dig',mp:16,cd:9,d:l=>`땅속으로 숨어 공격을 피하고, 가까운 적 발밑에서 솟아올라 ${pcs(3.4+l*.55)} 피해를 줘요`},
  {n:'통통 테니스공',k:'ball',mp:14,cd:8,d:l=>`커다란 공이 적 사이를 ${4+Math.floor(l/2)}번 튀어 다니며 ${pcs(1.75+l*.30)}씩 때려요. 같은 적은 세 번째부터 70%`},
  {n:'번개 발바닥',k:'bolt',mp:20,cd:11,d:l=>`앞발을 들면 번개가 ${4+Math.floor(l/2)}번 내리쳐요. 한 번에 ${pcs(2.1+l*.36)}, 마지막은 1.5배. 같은 적은 네 번째부터 70%`},
  {n:'꽁꽁 눈보라',k:'snow',mp:24,cd:15,d:l=>`주변을 ${(2.3+l*.14).toFixed(1)}초 얼려요. 얼 때 ${pcs(1.5+l*.28)}, 깨질 때 ${pcs(1.0+l*.18)} 피해. 언 적은 내려찍기에 1.5배. 보스는 4초 동안 공격이 느려져요`},
  {n:'꼬리 회오리',k:'twist',mp:26,cd:14,d:l=>`회오리가 적을 빨아들이며 ${pcs(.50+l*.09)}씩 계속 때리고, 사라질 때 ${pcs(1.4+l*.25)} 피해로 날려요`}];
SK.forEach((s,i)=>s.un=i+1);
const icS=i=>icn(i>11?i+9:i),icn=i=>`<span class="ic" style="--x:${i%6};--y:${Math.floor(i/6)}"></span>`;
// 평타 단계: 4레벨마다 저절로 오르고, 스킬 점수로 더 빨리 올릴 수 있음
const ATK_T=['','3연타','4연타, 마지막은 회오리','5연타, 뛰어올라 내려찍기','5연타와 날아가는 검기','타격마다 검기, 끝은 세 갈래'],atkT=()=>Math.min(5,1+S.ak+Math.floor(S.lv/4)),AKL=[2,5,8,12],akOk=()=>S.ak<4&&S.lv>=AKL[S.ak],atkN=()=>Math.min(5,2+atkT()),atkLn=()=>{const T=atkT(),e=D.act&&+D.act.k[1]>=atkN();return T<2?1:T<4?(e?3:T-1):e?3:2},TC=['','#ffffff','#7df5c4','#ffcf4a','#5cc4ff','#cf8cff'],atkC=()=>S.eq.w&&S.eq.w.el?EL[S.eq.w.el][1]:TC[atkT()];
// 직업마다 평타 설명이 다름
const ATK_J={mage:['','마법탄 3연발','4연발, 마지막은 여러 갈래','5연발, 떠올라 쏘는 커다란 탄','탄이 하나씩 더','탄이 둘씩 더'],arch:['','화살 3연발','4연발, 마지막은 여러 갈래','5연발, 물러나며 쏘는 큰 화살','화살이 하나씩 더','화살이 둘씩 더'],ninja:['','3연타','4연타, 마지막은 회오리','5연타, 뛰어올라 내려찍기','5연타와 날아가는 수리검','타격마다 수리검, 끝은 세 개']},atkD=t=>(ATK_J[S.job]||ATK_T)[t];
let rpgOn=false;const LATE=[],later=(t,f)=>LATE.push({t,f});   // 게임 시간 기준 예약(일시정지하면 같이 멈춤)
const P={hp:110,mp:50,bf:0,bk:1,cds:Array(16).fill(0),pcd:0,inv:0,combo:0,comboT:0,chain:0,chainT:0,hold:false,dead:false,hitS:0,slow:1,clk:0,gHold:false,guard:false,gT:-9,gWin:0,gv:100,gb:0,ctr:0,flick:0,rec:0};
const RPG={setJob:j=>setJob(j),JOBS:()=>JOBS,KIND,openJob:()=>openJob(),PJ:()=>PJ,P,ST,SK,TR,setW:i=>setWeapon(i),get WPN(){return WPN},ULTS:()=>ULTS,ultTap:()=>ultTap(),ultNext:()=>ultNext(),ultCine:()=>ultCine(),crown:(t,o)=>crownOn(t,o),TRT,get MON(){return MON},get BOSS(){return BOSS},get PAL(){return PAL},get BF(){return BF},hpC:s=>hpC(s),atC:s=>atC(s),palSet:t=>palSet(t),hit:(...a)=>hit(...a),get WARM(){return WARM},btr:i=>btr(i),worth:i=>worth(i),gainExp,hurt:(...a)=>hurt(...a),get atkT(){return atkT()},get atkN(){return atkN()},makeItem,get S(){return S},set S(v){S=v},M:[],start:(s)=>rpgStart(s),cast:i=>cast(i),skMesh,get SKE(){return SKE},get SKP(){return SKP},newSkill:u=>newSkill(u),SKO:()=>SKO,attack:()=>attack(),guardOn:()=>guardOn(),guardOff:()=>guardOff(),get run(){return run},get SHOT(){return SHOT},spawn:(t,x,z,b,e)=>spawnMon(t,x,z,b,e),next:()=>nextStage(),wear,fresh,openBag:t=>openBag(t),theme:t=>setTheme(t),gain:n=>gainExp(n),drop:(...a)=>drop(...a),info:()=>({hp:P.hp,mp:P.mp,stage:run.stage,wave:run.wave,phase:run.phase,mons:RPG.M.length,lv:S.lv,ex:S.ex,g:S.g,bag:S.bag.length,act:D.act&&D.act.k})};

/* ========== 19. 몬스터 만들기 ========== */
const MM=(L,o={})=>{const m=new THREE.Mesh(merge(L),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,...o}));m.castShadow=true;return m};
const shadowT=canvasTex(64,64,x=>{const g=x.createRadialGradient(32,32,4,32,32,31);g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
const RPOOL=[];                                             // 바닥 경고 원, 충격파 고리
const ringG=new THREE.RingGeometry(.86,1,48);ringG.rotateX(-Math.PI/2);const discG=new THREE.CircleGeometry(1,40);discG.rotateX(-Math.PI/2);
for(let i=0;i<10;i++){const a=new THREE.Mesh(ringG,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,depthWrite:false,fog:false})),b=new THREE.Mesh(discG,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,depthWrite:false,fog:false}));a.visible=b.visible=false;SC.add(a,b);RPOOL.push({a,b,t:9})}
let rpI=0;function ringFx(x,z,r,c,l,warn){const q=RPOOL[rpI++%RPOOL.length];q.a.renderOrder=q.b.renderOrder=warn?8:0;Object.assign(q,{x,z,r,l,warn,t:0});q.a.material.color.set(c);q.b.material.color.set(c);q.a.material.opacity=warn?.9:.5;q.b.material.opacity=warn?.3:.1;q.a.visible=q.b.visible=true;for(const o of[q.a,q.b])o.position.set(x,.05+rpI%10*.004,z);return q}
const barM=c=>new THREE.SpriteMaterial({color:c,depthTest:false,fog:false,transparent:true});
// 12단계까지는 단계 공식대로, 그 뒤로는 체력 7%, 공격 9%씩만 올라 손맛이 무뎌지지 않게
const hpC=s=>{const q=Math.min(s,12),l=Math.floor((q-1)/12);return(1+.52*(q-1)+.035*(q-1)*(q-1))*(1+.25*l)*Math.pow(1.045,Math.max(0,q-8))*(q>3&&q<12?1.2:1)*Math.pow(1.07,Math.max(0,s-12))},atC=s=>{const q=Math.min(s,12);return(1+.36*(q-1)+.026*(q-1)*(q-1))*Math.pow(1.03,Math.max(0,q-8))*Math.pow(1.09,Math.max(0,s-12))};
function crownOn(t,o){const h=gearOf(HG,'crown',HSHAPE.crown);h.scale.setScalar({mimic:1.1,golem:.9,spider:.75,bee:.62}[t]||.8);const[p,y,z]={slime:[o.b,.95,0],mush:[o.lid,.50,0],bee:[o.b,.24,.40],spider:[o.b,.22,.10],skel:[o.b,1.94,0],mimic:[o.lid,.34,.40],dragon:[o.b,2.02,.10],golem:[o.b,2.38,.10]}[t];h.position.set(0,y,z);p.add(h);o.crown=h}
function spawnMon(t,x,z,boss,et){
  const K=MON[t],th=run.theme,s=run.stage,o=K.mk(boss?boss[2]:K.c[th],th===3),k=(boss?2.3:K.heavy?1:.95+Math.random()*.15)*(et?1.3:1),hp=Math.round(K.hp*1.7*hpC(s)*(boss?s>12?14:8:et?K.heavy?2:2.5:1));
  o.g.scale.setScalar(.01);o.g.position.set(x,0,z);SC.add(o.g);
  if(boss)crownOn(t,o);
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.4),new THREE.MeshBasicMaterial({map:shadowT,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.03;sh.scale.setScalar(K.r*1.1);o.g.add(sh);
  const m={...o,sleep:K.amb&&!boss&&!et?1:0,et:et||null,fs:et&&et.includes('fast')?1.4:0,t,K,boss,k,x,z,vx:0,vz:0,hp,mh:hp,at:K.at*1.35*atC(s)*(boss?1.3:et?1.1:1),ex:Math.round(K.ex*(1+.22*(s-1))*(boss?9:et?3:1)),r:K.r*k,rg:K.rg*(boss?1.55:1),yaw:Math.random()*6,st:'in',tm:0,cd:(s<2&&run.wave<2?2.4:.6)+Math.random()*1.2,mv:0,wind:0,str:0,stun:0,slow:0,burn:0,ph:Math.random()*9,fl:0,mats:[]};
  o.g.traverse(q=>{if(q.isMesh&&q.material.emissive&&!q.material.userData.glow&&!m.mats.includes(q.material))m.mats.push(q.material)});
  m.bar=[new THREE.Sprite(barM('#2a1c1c')),new THREE.Sprite(barM('#f0523f'))];m.bar.forEach((q,i)=>{q.center.set(0,.5);q.renderOrder=20+i;q.visible=false;SC.add(q)});RPG.M.push(m);puff(x,z,4,.8);if(et)eliteIn(m);if(!boss)meet(m);return m}
function removeMon(m){SC.remove(m.g);m.bar.forEach(b=>{SC.remove(b);b.material.dispose()});m.g.traverse(q=>{if(q.isMesh||q.isSprite){if(q.isMesh&&!q.geometry.userData.keep&&!q.userData.keep)q.geometry.dispose();q.material.dispose()}});const i=RPG.M.indexOf(m);if(i>=0)RPG.M.splice(i,1)}

/* ========== 20. 피해 숫자, 검기, 투사체, 전리품 ========== */
const NUM=[];
/* 타격 숫자: 그러데이션 숫자 그림을 미리 그려 두고 몬스터 머리 위로 한 줄씩 쌓음 */
function dmgAtlas(){const W=64,H=84,c=document.createElement('canvas'),x=c.getContext('2d');c.width=W*11;c.height=H*2;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.font=`64px ${getComputedStyle(document.body).fontFamily}`;
  [['#fff7b0','#ffc02e','#ff6a1a','#6a2408','#fff'],['#ffe3f4','#ff5fb0','#b32bff','#4a0a5c','#fff']].forEach((k,r)=>{const g=x.createLinearGradient(0,r*H+12,0,r*H+H-12);g.addColorStop(0,k[0]);g.addColorStop(.48,k[1]);g.addColorStop(1,k[2]);for(let i=0;i<11;i++){const s=i<10?''+i:'!',a=W*(i+.5),b=H*(r+.5)+3;x.save();x.beginPath();x.rect(i*W,r*H,W,H);x.clip();x.strokeStyle=k[3];x.lineWidth=15;x.strokeText(s,a,b);x.strokeStyle=k[4];x.lineWidth=7;x.strokeText(s,a,b);x.fillStyle=g;x.fillText(s,a,b);x.restore()}});
  $('nums').style.setProperty('--dg',`url(${c.toDataURL()})`)}
function dmg(m,d,cr,x,y,z,bg){if(T0>(m.nt||0)||m.nc>4){m.nc=0;for(const n of NUM)if(n.m===m&&n.dg&&n.t<n.l&&!n.fx){n.t=Math.max(n.t,n.l*.84);n.fx=m.nx;n.fy=m.cy}m.nx=null}m.nt=T0+.16;m.na=[x,y,z];const w=(cr?32:23)*(bg?1.28:1),q=NUM.find(n=>n.t>=n.l)||NUM.reduce((a,b)=>b.t/b.l>a.t/a.l?b:a);if(m.nc===0){m.nh=0;m.nw=0}const s=d+(cr?'!':'');
  Object.assign(q,{m,fx:0,fy:0,x,y,z,t:0,l:cr?1.05:.9,big:cr||bg,dg:1,off:m.nh+w*.5,sx:rr(3)});m.nh+=w*.96*(innerHeight<480?.82:1);m.nw=Math.max(m.nw,(s.length+.5)*w*.73);m.nc++;
  q.e.className='dg'+(cr?' cr':'')+(bg?' bg':'');q.e.innerHTML=[...s].map(c=>`<i style="--n:${c==='!'?10:c}"></i>`).join('');q.e.style.zIndex=Math.min(9,m.nc);q.e.hidden=false}
/* 몬스터마다 숫자 기둥 자리: 머리 위, 화면 위 표시줄 아래, 옆 기둥과 안 겹치게 */
const COL=[];function numCols(){COL.length=0;const W=innerWidth,H=innerHeight,top=H<480?66:run.boss?118:P.chain>2?112:84;for(const q of NUM)if(q.t<q.l&&q.dg&&!q.fx&&!COL.includes(q.m))COL.push(q.m);
  for(const m of COL){va.set(...m.na).project(CAM);m.cx=(va.x+1)/2*W;m.cy=Math.max((1-va.y)/2*H-14,top+m.nh)}COL.sort((a,b)=>a.cx-b.cx);for(let k=0;k<7;k++)for(let i=1;i<COL.length;i++){const a=COL[i-1],b=COL[i],g=(a.nw+b.nw)/2+6-(b.cx-a.cx);if(g>0&&a.cy-a.nh<b.cy&&b.cy-b.nh<a.cy){a.cx-=g/2;b.cx+=g/2}}
  if(COL.reduce((a,m)=>a+m.nw+6,0)>W*.94)COL.forEach((m,i)=>{m.cy-=(i%3)*30});
  for(const m of COL){m.cx=cl(m.cx,m.nw/2+4,W-m.nw/2-4);m.nx=m.nx==null?m.cx:m.nx+(m.cx-m.nx)*.35}}
function num(x,y,z,s,c,big){const q=NUM.find(n=>n.t>=n.l)||NUM[0];q.e.className='';q.e.style.zIndex=10;Object.assign(q,{dg:0,off:0,sx:0,x:x+rr(.35),y,z:z+rr(.35),t:0,l:big?1:.75,big});q.e.textContent=s;q.e.style.color=c;q.e.style.fontSize=(big?34:22)+'px';q.e.hidden=false;return q}
let gN=null;function goldNum(x,z,v){if(gN&&gN.q.t<.45&&gN.q.e.textContent===gN.s){gN.v+=v;gN.s='+'+gN.v;gN.q.e.textContent=gN.s;gN.q.t=Math.min(gN.q.t,.12);return}gN={v,s:'+'+v,q:num(x,1.6,z,'+'+v,'#ffd95a')}}
function numStep(dt){numCols();for(const q of NUM){if(q.t>=q.l)continue;q.t+=dt;if(q.t>=q.l){q.e.hidden=true;continue}const u=q.t/q.l;va.set(q.x,q.y+(q.dg?.25*u:1.3*Math.sin(Math.min(1,u*1.3)*1.57)),q.z).project(CAM);const s=q.dg?(q.big?1+.9*Math.max(0,1-u*7):1+.6*Math.max(0,1-u*8)):q.big?1+.7*Math.max(0,1-u*6):1+.35*Math.max(0,1-u*7);q.e.style.transform=`translate(${q.dg?(q.fx||q.m.nx)+q.sx:(va.x+1)/2*innerWidth}px,${q.dg?(q.fx?q.fy:q.m.cy)-q.off-24*Math.max(0,u-.6):Math.max(innerHeight<480?60:run.boss&&!$('boss').hidden?150:92,(1-va.y)/2*innerHeight)}px) translate(-50%,-50%) scale(${s})`;q.e.style.opacity=u>.65?(1-u)/.35:1}}
const TRN=44,TRH=11,trG=new THREE.BufferGeometry(),trP=new Float32Array(TRN*6),trC=new Float32Array(TRN*8),trI=[];for(let i=0;i<TRN-1;i++){const a=i*2;trI.push(a,a+1,a+2,a+2,a+1,a+3)}
trG.setAttribute('position',new THREE.BufferAttribute(trP,3));trG.setAttribute('color',new THREE.BufferAttribute(trC,4));trG.setIndex(trI);
const TRAIL=new THREE.Mesh(trG,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,fog:false}));TRAIL.frustumCulled=false;TRAIL.visible=false;SC.add(TRAIL);
const trH=[];const trCol=new THREE.Color();
function trailStep(on){
  if(on&&D.armed&&!D.bw&&!(D.act&&D.act.k[0]==='a'&&JRG())){const W=D.dual&&D.ny!=null&&D.act&&D.act.k==='a2'?WP2:WPN,a=W.localToWorld(V(0,tLen*1.04,0)),b=W.localToWorld(V(0,tLen*.35,0));trH.unshift([a,b]);if(trH.length>TRH)trH.pop()}else if(trH.length){trH.pop();trH.pop()}
  TRAIL.visible=trH.length>2;if(!TRAIL.visible)return;const e=S.eq.w&&S.eq.w.el,up=S.eq.w&&S.eq.w.up||0;trCol.set(up>9?pick(['#ff6a8a','#ffd24a','#7af08a','#62c8ff','#c08aff']):up>1?UPC[up]:e||atkT()>1?atkC():'#fff3c8');
  const n=trH.length-1,cr=(a,b,c,d,t)=>.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);        // 표본 사이를 곡선으로 이음
  for(let i=0;i<TRN;i++){const u=i/(TRN-1)*n,k=Math.min(n-1,Math.floor(u)),t=u-k,H=j=>trH[cl(j,0,n)],f=(1-i/(TRN-1))**1.4;for(let e=0;e<2;e++){const a=H(k-1)[e],b=H(k)[e],c=H(k+1)[e],d=H(k+2)[e];trP[i*6+e*3]=cr(a.x,b.x,c.x,d.x,t);trP[i*6+e*3+1]=cr(a.y,b.y,c.y,d.y,t);trP[i*6+e*3+2]=cr(a.z,b.z,c.z,d.z,t)}trC.set([trCol.r,trCol.g,trCol.b,f*.9,trCol.r,trCol.g,trCol.b,f*.12],i*8)}
  trG.attributes.position.needsUpdate=trG.attributes.color.needsUpdate=true}
const SHOT=[],FALL=[],LOOT=[];
const webT=canvasTex(96,96,x=>{x.translate(48,48);x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=3;for(let i=0;i<8;i++){x.beginPath();x.moveTo(0,0);x.lineTo(Math.cos(i*.785)*44,Math.sin(i*.785)*44);x.stroke()}for(const r of[14,27,40]){x.beginPath();for(let i=0;i<=8;i++)x.lineTo(Math.cos(i*.785)*r,Math.sin(i*.785)*r);x.stroke()}});
/* 불덩이: 앞은 둥글고 뒤로 꼬리가 흐르는 혜성 모양. 겉불, 속불, 심지, 바닥 빛 */
let FBA=null;function fbKit(){if(FBA)return FBA;const P_=[];for(let i=0;i<=16;i++){const u=i/16,z=.34-u*1.75,r=u<.2?.34*Math.sin(Math.acos(1-u/.2*1)):.34*Math.pow(1-(u-.2)/.8,1.25)*(1+.06*Math.sin(u*26));P_.push(new THREE.Vector2(Math.max(.001,r),z))}const g=new THREE.LatheGeometry(P_,18);g.rotateX(Math.PI/2);
  const fl=(c,n,a)=>{const t=canvasTex(128,256,(x,w,h)=>{const k=x.createLinearGradient(0,0,0,h);c.forEach((v,i)=>k.addColorStop(i/(c.length-1),v));x.fillStyle=k;x.fillRect(0,0,w,h);x.globalCompositeOperation=a;for(let i=0;i<n;i++){const u=Math.random()*w,l=50+Math.random()*120,q=3+Math.random()*9,y=Math.random()*h;for(const o of[-w,0,w]){const e=x.createLinearGradient(0,y,0,y+l);e.addColorStop(0,'rgba(0,0,0,0)');e.addColorStop(.5,'rgba(0,0,0,.55)');e.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=e;x.beginPath();x.ellipse(u+o,y+l/2,q,l/2,0,0,7);x.fill()}}});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
  const M=(o)=>new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,...o});
  const glow=canvasTex(64,64,x=>{const k=x.createRadialGradient(32,32,2,32,32,31);k.addColorStop(0,'rgba(255,255,255,1)');k.addColorStop(.4,'rgba(255,255,255,.42)');k.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=k;x.fillRect(0,0,64,64)});
  const mk=(a,b,c,d)=>({out:M({map:fl(['#ffffff','#ffe0b0','#ff8a3a','rgba(255,60,10,0)'].map((v,i)=>i===3?'rgba(120,30,10,0)':v),16,'destination-out'),color:a,opacity:.92}),inn:M({color:b,opacity:.96}),core:M({color:c}),gl:new THREE.SpriteMaterial({map:glow,color:a,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}),fl:M({map:glow,color:d,opacity:.5,blending:THREE.AdditiveBlending})});
  return FBA={g,core:new THREE.SphereGeometry(.19,16,12),pl:waveG0,foe:mk('#ff5a1e','#ffc23a','#fffbe0','#ff7a2a'),me:mk('#3aa0ff','#a6ecff','#ffffff','#5ab8ff')}}
function fireball(mine){const k=fbKit(),q=mine?k.me:k.foe,g=new THREE.Group(),h=new THREE.Group(),a=new THREE.Mesh(k.g,q.out),b=new THREE.Mesh(k.g,q.inn),c=new THREE.Mesh(k.core,q.core),s=new THREE.Sprite(q.gl),f=new THREE.Mesh(k.pl,q.fl);b.scale.set(.66,.66,.70);b.position.z=.03;c.position.z=.10;s.scale.setScalar(1.55);f.scale.setScalar(1.9);h.add(a,b,c);a.renderOrder=6;b.renderOrder=7;c.renderOrder=8;g.add(h,s,f);g.h=h;g.f=f;g.k=q;g.material={rotation:0,dispose(){}};return g}
function shoot(m,a,sp=6.2,kind){const web=kind==='web',y=Math.min(1.25,m.K.eye*m.k);let s;if(web){s=new THREE.Sprite(new THREE.SpriteMaterial({map:webT,transparent:true,depthWrite:false,fog:false}));s.scale.setScalar(.95)}else{s=fireball(false);s.h.rotation.y=a;s.f.position.y=.08-y;s.scale.setScalar(m.boss?1.35:1)}
  s.position.set(m.x+Math.sin(a)*m.r,y,m.z+Math.cos(a)*m.r);SC.add(s);SHOT.push({s,vx:Math.sin(a)*sp,vz:Math.cos(a)*sp,t:0,at:m.at*(web?.6:1),web})}
const beamT=canvasTex(16,64,x=>{const g=x.createLinearGradient(0,0,0,64);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.95)');x.fillStyle=g;x.fillRect(4,0,8,64)});
function drop(k,x,z,v){
  const g=new THREE.Group();let m;
  if(k==='gold')m=MM([cyl(.17,.17,.05,.2,'#ffcf3a',14),cyl(.17,.17,.05,.27,'#ffdf6a',14)],{metalness:.3,roughness:.3,emissive:'#6a4a00'});
  else if(k==='pot')m=MM([sphG(.2,0,.25,0,'#f0405a'),cyl(.07,.07,.16,.48,'#fbe9e9'),cyl(.09,.09,.06,.58,'#9a6a3a')],{roughness:.2,emissive:'#4a0a14'});
  else if(v.m&&v.s!=='c'){const g=v.s==='w'?wGeo(v.m).g:v.s==='h'?HG[v.m]||(HG[v.m]=mergeG(HSHAPE[v.m]())):mkNeck(v).geometry;m=new THREE.Mesh(g,gMat({el:v.r?RAR[v.r][1]:'',side:v.s==='w'?THREE.FrontSide:THREE.DoubleSide}));m.castShadow=true;m.scale.setScalar(v.s==='w'?.72:v.s==='h'?.9:1);const h=new THREE.Group();h.add(m);if(v.s==='w'){m.rotation.z=-.7;m.position.set(-.42,.30,0)}else m.position.y=v.s==='h'?.22:.62;m=h}
  else if(v.m){m=new THREE.Mesh(clGeo(v.m),gMat({el:v.r?RAR[v.r][1]:''}));m.castShadow=true}
  else{m=MM(({w:()=>[boxG(.10,.85,.05,0,.55,0,RAR[v.r][1],.6),boxG(.36,.08,.08,.16,.30,0,'#8a6a3a',.6)],c:()=>[boxG(.42,.44,.18,0,.36,0,RAR[v.r][1]),boxG(.70,.16,.16,0,.50,0,RAR[v.r][1])],h:()=>[cyl(.12,.26,.30,.32,RAR[v.r][1]),cyl(.36,.36,.05,.17,RAR[v.r][1])],n:()=>[(()=>{const q=new THREE.TorusGeometry(.2,.045,8,20);q.translate(0,.4,0);return[q,RAR[v.r][1]]})(),sphG(.09,0,.17,.04,'#fff')]})[v.s](),{emissive:RAR[v.r][1],emissiveIntensity:.25})}
  if(k==='item'){if(v.r>0){const hi=v.r>2,H=hi?v.r*2.1:3.2+v.r,b=new THREE.Mesh(new THREE.PlaneGeometry(hi?1.1:.5,H),new THREE.MeshBasicMaterial({map:beamT,color:v.r===4?'#ff7a10':v.r===3?'#ff4fc0':RAR[v.r][1],transparent:true,depthWrite:false,blending:hi?THREE.NormalBlending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));b.position.y=H/2;g.add(b);g.beam=b}if(v.r>2)m.scale.setScalar(1.6)}
  g.add(m);g.position.set(x,.3,z);SC.add(g);const a=Math.random()*6.28;LOOT.push({g,m,k,v,t:0,vy:5.5,vx:Math.cos(a)*1.8,vz:Math.sin(a)*1.8})}
const rollR=b=>{const q=Math.random()*100,[a,c,d,e]=b?[2.5,11,40,82]:[1.2,5,17,46];return q<a?4:q<c?3:q<d?2:q<e?1:0};
function lootFrom(m){
  const s=run.stage;for(let i=0;i<(m.boss?7:Math.random()<.75?1:0);i++)drop('gold',m.x,m.z,Math.round((3+s*1.6)*(.8+Math.random()*.5)));
  if(Math.random()<(m.boss?1:.07))drop('pot',m.x,m.z);
  for(let i=0;i<(m.boss?3:Math.random()<.17?1:0);i++){let q=m.boss&&i===0?Math.max(2,rollR(1)):rollR(m.boss);if(m.boss&&i===0&&s>6){if(q<4&&S.lg>=2)q=4;S.lg=q===4?0:S.lg+1}const it=makeItem(pick(['w','c','h','n','w','c']),Math.max(1,s+rint(-1,1)),q);if(q===4){run.lgd=1;later(.5,()=>drop('item',m.x,m.z,it))}else drop('item',m.x,m.z,it)}if(m.et){for(let i=0;i<3;i++)drop('gold',m.x,m.z,Math.round((3+s*1.6)*1.3));drop('item',m.x,m.z,makeItem(pick(['w','c','h','n']),s,Math.random()<.5?2:1))}if(m.boss&&s>=S.top)drop('item',m.x,m.z,makeItem('w',s+1,Math.max(2,Math.min(3,rollR(1)))))}
function lootStep(dt){
  for(let i=LOOT.length;i--;){const l=LOOT[i],p=l.g.position;l.t+=dt;if(p.y>0||l.vy>0){l.vy-=18*dt;p.y=Math.max(0,p.y+l.vy*dt);p.x+=l.vx*dt;p.z+=l.vz*dt;if(p.y<=0){l.vy=0;if(l.k==='item'&&l.v.r>2&&!l.ld){l.ld=1;landFx(l)}}}
    l.m.rotation.y+=dt*2.2;if(l.g.beam)l.g.beam.rotation.y=Math.atan2(CAM.position.x-p.x,CAM.position.z-p.z);
    const d=Math.hypot(p.x-D.x,p.z-D.z);if(l.t>(l.ld?1.25:.55)&&d<(run.phase==='clear'?30:palOn('mimic')?9:2.6)&&!P.dead){if(d>3&&run.phase==='fight')palSay('mimic','냠!');const q=Math.min(1,dt*(d<1.2?20:9));p.x+=(D.x-p.x)*q;p.z+=(D.z-p.z)*q;
      if(d<.8){if(l.k==='gold'){S.g+=l.v;sfx('coin');goldNum(p.x,p.z,l.v)}else if(l.k==='pot'){S.pot=Math.min(9,S.pot+1);sfx('coin');num(p.x,1.6,p.z,'물약 +1','#ff9aa8')}
        else if(regLook(l.v),junkIt(l.v)){S.g+=price(l.v);run.jk=(run.jk||0)+1;sfx('coin');goldNum(p.x,p.z,price(l.v))}
        else{S.bag.push(l.v);run.got.push(l.v);sfx(l.v.r>2?'rare':'item');if(S.bag.length>30){const L=S.bag.filter(i=>i.r<2),w=(L.length?L:S.bag).reduce((a,b)=>worth(b)<worth(a)?b:a);S.g+=price(w);S.bag=S.bag.filter(i=>i!==w);toast(`가방이 가득 차서 ${w.n} 팔았어요 +${price(w)}골드`,RAR[w.r][1])}else toast(l.v.n,RAR[l.v.r][1]);save();if(btr(l.v))$('bagB').classList.add('new')}
        killLoot(i);rhud()}}}}
// 나무 정령의 뿌리 솟구치기
const RTS=[];function rootFx(x,z){let q=RTS.find(o=>!o.g.visible);if(!q){const g=G3();for(let i=0;i<5;i++){const a=i*1.2566,m=PM('root','wood',()=>[pc('#7a5638',[0,-.2,0],[.10,.55,.05],.16,.11),pc('#7a5638',[.10,.55,.05],[-.06,1.15,0],.11,.02)],{h:.06,noise:.04,nf:7});m.position.set(Math.cos(a)*.75,0,Math.sin(a)*.75);m.rotation.set(Math.sin(a)*.35,a,-Math.cos(a)*.35);g.add(m)}SC.add(g);q={g,t:0};RTS.push(q)}q.t=0;q.g.visible=true;q.g.position.set(x,0,z);q.g.rotation.y=Math.random()*6}
function rootStep(dt){for(const q of RTS)if(q.g.visible){q.t+=dt;const u=q.t/.75;if(u>=1){q.g.visible=false;continue}q.g.scale.set(1,Math.max(.01,Math.min(1,u*8)*(1-ss(.55,1,u))),1)}}
const killLoot=i=>{const l=LOOT[i];SC.remove(l.g);l.g.traverse(q=>{if(q.isMesh){if(!q.geometry.userData.keep)q.geometry.dispose();q.material.dispose()}});LOOT.splice(i,1)};
let toastT=0;const toast=(s,c)=>{const e=$('toast');e.textContent=s;const up_=!$('bagP').hidden||!$('res').hidden;e.style.bottom=up_?'auto':'';e.style.top=up_?($('bagP').hidden?'64px':'76px'):'';e.style.color=c||'#fffaf2';e.className='';void e.offsetWidth;e.className='go'};

/* ========== 21. 전투 ========== */
const nearest=(x,z,r)=>{let b=null,d=r;for(const m of RPG.M){if(m.st==='die'||m.st==='in')continue;const q=Math.hypot(m.x-x,m.z-z)-m.r;if(q<d){d=q;b=m}}return b};
// 콤보 20, 50, 100마다 공격력이 오름
const cbT=()=>P.chain>=100?3:P.chain>=50?2:P.chain>=20?1:0,cbK=()=>1+.05*cbT();
function hit(m,mul,o={}){
  if(m.st==='die')return;const jn=S.job==='ninja',bs=!!(o.pb||o.wv||!o.sk&&!o.ch&&!o.dot&&D.act&&D.act.k[0]==='a'),cr=o.cr||Math.random()*100<ST.cr;let d=Math.max(1,Math.round(ST.at*mul*(bs?(1+.06*S.ak)*(wTr().pw||1)*(jn&&!o.sh?.54:1):o.sk&&S.job==='mage'&&!o.ul?1.2:1)*(S.job==='war'&&D.act&&D.act.k==='ctr'?1.3:1)*(P.bf>0?P.bk:1)*cbK()*(m.vul>0?1.15:1)*(m.grog>0?1.3:1)*(o.cr&&!o.ul&&m.boss&&D.act&&D.act.k==='ctr'?1.6:1)*(o.zap&&m.wet>0?1.5:1)*(m.frz>0&&D.act&&(D.act.k==='a3'||D.act.k==='a5'||D.act.k==='dig'||D.act.k==='ctr')?1.5:1)*(.9+Math.random()*.2)*(cr?1.8:1)*(elGuard(m)?.5:1)*(o.ul&&palOn('dragon')?1.1:1)*(D.act&&D.act.k==='ctr'&&palOn('skel')?1.25:1)));if(o.ul&&m.boss){const A=ULT.a;d=Math.min(d,Math.max(1,Math.round((o.so?.08:A.u===2&&!o.cr?.14:A.tp>=20?.25:.20)*m.mh-(A.bd||0))));A.bd=(A.bd||0)+d}m.hp-=d;m.fl=o.cr?.65:1;
  if(bs&&wTr().st&&!o.stun&&!m.boss)o.stun=wTr().st;const a=o.a??Math.atan2(m.x-D.x,m.z-D.z),kb=((o.kb??3.5)+(bs&&wTr().kb||0))*(m.boss?.12:m.K.heavy?.45:1);m.vx+=Math.sin(a)*kb;m.vz+=Math.cos(a)*kb;
  if(m.hitFx&&!o.dot){m.hitFx(a,o.big?1.5:1);const c=m.slime,k=m.k;for(let i=0;i<(o.big?7:4);i++)droplet(c,m.x+rr(.25)*k,.5*k+rr(.2),m.z+rr(.25)*k,Math.sin(a)*(1.5+Math.random()*3)+rr(1.6),2+Math.random()*2.6,Math.cos(a)*(1.5+Math.random()*3)+rr(1.6),(.05+Math.random()*.07)*Math.sqrt(k))}
  if(!m.boss&&!o.so){if(o.stun)m.stun=Math.max(m.stun,o.stun);else if(!m.K.heavy||cr){m.stun=Math.max(m.stun,.22);if(m.st==='wind'&&(o.big||m.wind<.45)){m.st='go';m.cd=.4;m.wind=0}}}else if(o.stun&&m.boss)m.stun=Math.max(m.stun,.35);
  const fin=o.pb?!!o.fin:!o.wv&&bs&&D.act&&+D.act.k[1]>=atkN(),ln=Math.min(d,o.ln||(bs?atkLn():1));if(!m.boss&&!m.K.heavy&&(fin||o.cr&&!o.ul)){m.hv=5.2;m.sq=0}
  if(!o.nn){const x=m.x+(o.sx||0),y=m.K.top*m.k+.34,z=m.z;let left=d;for(let i=0;i<ln;i++){const v=i===ln-1?left:Math.max(1,Math.min(left-(ln-1-i),Math.round(d/ln*(.85+Math.random()*.3))));left-=v;i?later(.065*i,()=>{dmg(m,v,cr,x,y,z,fin&&i===ln-1);sfx('tick2')}):dmg(m,v,cr,x,y,z,fin&&ln<2)}}
  if(!o.dot&&!o.so)burstFx(m.x,Math.min(1.7,m.K.top*.5*m.k),m.z,(o.big||cr?2.1:1.4)*(1+.09*atkT()));
  for(let i=0;i<(o.so?1:cr?5:3);i++)spawn('star',m.x+rr(.3),1+rr(.4),m.z+rr(.3),Math.sin(a)*2+rr(2),1.5+Math.random()*1.5,Math.cos(a)*2+rr(2),.35,cr?.30:.2);
  if(o.so){sfx('tick2');P.chain++;P.chainT=palOn('bat')?5:3;run.maxC=Math.max(run.maxC||0,P.chain);ulGain(.3);if(ST.le)P.hp=Math.min(ST.hp,P.hp+d*ST.le/100)}
  else if(!o.dot){sfx(cr?'crit':'hit');P.hitS=Math.max(P.hitS,o.sk?.03:o.wv||o.sh?.012:o.pb&&!o.big?.022:jn?.028:cr?.085:.045);cam.shake=Math.max(cam.shake,o.wv?.12:cr?.42:o.big?.40:.22);P.mp=Math.min(ST.mp,P.mp+1.6);P.chain++;P.chainT=palOn('bat')?5:3;run.maxC=Math.max(run.maxC||0,P.chain);ulGain(o.cr&&!o.ul?1.6:.8);if(ST.le)P.hp=Math.min(ST.hp,P.hp+d*ST.le/100);
    const e=S.eq.w&&S.eq.w.el;if(e==='fire')m.burn=2.4;if(e==='ice')m.slow=2;if(e==='bolt'&&!o.ch&&!o.ul&&Math.random()<.35){const q=RPG.M.filter(n=>n!==m&&n.st!=='die'&&Math.hypot(n.x-m.x,n.z-m.z)<4.5)[0];if(q){hit(q,mul*.5,{ch:1,kb:1});for(let i=0;i<5;i++)spawn('star',m.x+(q.x-m.x)*i/5,1.1,m.z+(q.z-m.z)*i/5,0,.4,0,.25,.25)}}}
  if(fin&&!o.dot&&m.hp>0)palFin(m);if(bs&&jn&&!o.sh&&!o.wv&&!o.dot&&m.hp>0)shadow(m,mul);if(m.hp<=0)die(m);rhud()}
function die(m){ulGain(m.boss?0:1.5);m.st='die';m.tm=0;if(m.slime){sfx('splat');goo(m,1.25);for(let i=0;i<(m.boss?26:12);i++){const a=Math.random()*6.28,v=1.5+Math.random()*3.4;droplet(m.slime,m.x+rr(.3)*m.k,.4*m.k+Math.random()*.4,m.z+rr(.3)*m.k,Math.sin(a)*v,2.4+Math.random()*3.4,Math.cos(a)*v,(.06+Math.random()*.10)*Math.sqrt(m.k))}}if(m.K.gold)for(let i=0;i<5;i++)drop('gold',m.x,m.z,Math.round(4+run.stage*2));sfx(m.boss?'boom':'pop');puff(m.x,m.z,m.boss?10:4,1.1);for(let i=0;i<(m.boss?16:6);i++)spawn('star',m.x+rr(.5),1+rr(.6),m.z+rr(.5),rr(3.5),2+Math.random()*2.5,rr(3.5),.7,.34);gainExp(m.ex);lootFrom(m);run.last=m.t;if(m.et)eliteOut(m);if(m.boss)S.bb[run.theme*2+Math.floor((run.stage-1)/12)%2]=1;if(m.boss){cam.shake=.9;P.slow=.25;P.slowT=.65}}
let nskT=0;const nskQ=[];function newSkill(u){if(P.dead)return;if(nskT>0&&!$('nsk').hidden){nskQ.push(u);nskT=Math.min(nskT,1.3);return}const e=$('nsk'),on=S.sl.includes(u);e.innerHTML=`${icS(u)}<span><small>새 스킬!</small>${SK[u].n}<small>${on?'바로 쓸 수 있어요':'눌러서 바꿔 끼우기'}</small></span>`;e.dataset.u=u;e.style.top=innerHeight>480&&!$('boss').hidden?'calc(env(safe-area-inset-top) + 168px)':'';e.hidden=false;nskT=2.8;sfx('rare')}
function gainExp(n){S.ex+=n;while(S.ex>=need(S.lv)){S.ex-=need(S.lv);S.lv++;S.sp++;if(S.lv%4===0&&atkT()>Math.min(5,1+S.ak+Math.floor((S.lv-1)/4))){const q=atkD(atkT());later(1.7,()=>toast(`평타가 강해졌어요! ${q}`,'#ffe27a'))}calc();if(!P.dead){P.hp=Math.min(ST.hp,P.hp+ST.hp*.4);P.mp=ST.mp}sfx('level');say('레벨 업!',true);lvFx();for(let i=0;i<14;i++)spawn('star',D.x+rr(.8),.3+Math.random(),D.z+rr(.8),rr(.8),2.5+Math.random()*2,rr(.8),1,.36);const u=SK.findIndex((s,i)=>s.un===S.lv&&!s.job);if(S.job&&(S.lv===15||S.lv===30)){calc();later(2.6,()=>{toast(`${josa(jName(),'으로','로')} 올라섰어요! 공격력 +5%`,'#ffe27a');sfx('rare')})}if(!S.job&&S.lv===JLV)later(2.4,()=>toast('이제 직업을 고를 수 있어요!','#ffe27a'));if(u>=0){S.sk[u]=Math.max(1,S.sk[u]);later(.9,()=>newSkill(u))}{const q=ULTS.findIndex(o=>o.lv===S.lv);if(q>0){S.un=q;later(3.6,()=>{toast(`새 필살기! ${ULTS[q].n}`,'#ffe27a');sfx('rare')})}}save();skillUI()}rhud()}
/* ---------- 막기와 패링: 누르고 있으면 막기, 맞기 직전에 누르면 패링 ---------- */
const bPip=()=>{const b=run.boss,n=b?b.pc||0:0;document.querySelectorAll('#bpip i').forEach((e,i)=>e.className=b&&b.grog>0?'g':i<n?'on':'')};
function guardOn(){if(P.dead||!rpgOn||paused)return;if(P.gb>0){toast('막기가 깨졌어요. 잠깐만!');P.gWin=0;P.gT=P.clk;P.gHold=true;$('gd').classList.add('on');return}P.gWin=P.clk-P.gT>.7?.27:0;P.gT=P.clk;P.gHold=true;D.wantSit=false;if(D.act&&D.act.k[0]==='a')endAct();$('gd').classList.add('on');palGuard()}
const guardOff=()=>{P.gHold=false;P.gMin=rpgOn&&!P.dead&&P.clk-P.gT<.38?P.gT+.38:0;$('gd').classList.remove('on')};
let ctrOn=false;
// 막는 동안 앞에 뜨는 빛 방패
const SHLD=new THREE.Mesh(new THREE.PlaneGeometry(2.5,2.9),new THREE.MeshBasicMaterial({map:canvasTex(128,148,x=>{const p=new Path2D('M64 6C84 20 104 24 120 24C122 86 106 122 64 142C22 122 6 86 8 24C24 24 44 20 64 6Z'),g=x.createLinearGradient(0,0,0,148);g.addColorStop(0,'rgba(190,232,255,.85)');g.addColorStop(1,'rgba(70,140,255,.45)');x.fillStyle=g;x.fill(p);x.lineWidth=7;x.strokeStyle='rgba(255,255,255,.95)';x.stroke(p);x.fillStyle='rgba(255,255,255,.8)';for(const[a,b,c,d,r]of[[64,84,17,14,0],[39,64,7,10,-.4],[54,50,7.5,11,-.1],[74,50,7.5,11,.1],[89,64,7,10,.4]]){x.beginPath();x.ellipse(a,b,c,d,r,0,7);x.fill()}}),transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false}));SHLD.visible=false;SHLD.renderOrder=7;SC.add(SHLD);let shK=0;
function guardStep(dt){
  P.clk+=dt;P.gb=Math.max(0,P.gb-dt);P.ctr=Math.max(0,P.ctr-dt);P.flick=Math.max(0,P.flick-dt);P.rec=Math.max(0,P.rec-dt*5);
  {const on=P.guard&&!P.dead;shK+=((on?1:0)-shK)*damp(on?26:16,dt);SHLD.visible=shK>.04&&!ULT.on;if(SHLD.visible){SHLD.position.set(D.x+Math.sin(D.yaw)*1.25,1.75,D.z+Math.cos(D.yaw)*1.25);SHLD.rotation.y=D.yaw;SHLD.scale.setScalar(.55+.45*shK+.12*P.rec);SHLD.material.opacity=shK*(.55+.30*P.rec+.10*Math.sin(T0*7))*(P.gv<35?.6+.4*Math.sin(T0*22):1)}}
  const was=P.guard;P.guard=(P.gHold||!!KEY.KeyO||P.gMin>P.clk)&&!D.act&&!D.air&&D.crouch<=0&&P.gb<=0&&!P.dead;if(!P.guard)P.gv=Math.min(100,P.gv+dt*(P.gb>0?60:26));
  if(P.guard){D.standW=1;D.moveK=.26;let b=null,s=8;for(const m of RPG.M){if(m.st==='die'||m.st==='in')continue;const q=Math.hypot(m.x-D.x,m.z-D.z)-m.r-(m.st==='wind'?4:0);if(q<s){s=q;b=m}}if(b)D.yaw+=angd(Math.atan2(b.x-D.x,b.z-D.z)-D.yaw)*damp(16,dt)}
  else if(was&&!D.act){D.standW=0}
  $('gd').style.setProperty('--c',P.gb>0?'100%':(100-P.gv)+'%');const c=P.ctr>0&&!P.dead;if(c!==ctrOn){ctrOn=c;$('atk').classList.toggle('ctr',c);$('atkL').textContent=c?'반격!':'공격'}}
const spark=(n,c)=>{const x=D.x+Math.sin(D.yaw)*1.1,z=D.z+Math.cos(D.yaw)*1.1;for(let i=0;i<n;i++)spawn('star',x+rr(.3),1.9+rr(.5),z+rr(.3),rr(5),1+Math.random()*3,rr(5),.4,.32);ringFx(x,z,n>8?2.6:1.3,c,.3)};
function defend(d,x,z,src){                                 // true면 피해 처리 끝
  if(!P.guard)return false;const shot=src&&src.s&&src.s.isObject3D,m=shot?null:src;D.yaw+=angd(Math.atan2(x-D.x,z-D.z)-D.yaw)*.6;
  if(P.clk-P.gT<=P.gWin){
    P.inv=.45;P.ctr=2.4;P.gv=100;P.mp=Math.min(ST.mp,P.mp+12);P.slow=.22;P.slowT=.26;P.flick=.28;cam.shake=Math.max(cam.shake,.5);sfx('parry');spark(14,'#ffffff');num(D.x,4.1,D.z,'패링!','#ffe27a',true);P.gT=-9;ulGain(11);run.parry=(run.parry||0)+1;P.cm=m||null;if(TR.has('parry'))later(.12,()=>foes(D.x,D.z,8).slice(0,3).forEach((q,i)=>later(.09*i,()=>{if(live(q))zapAt(q,1.3)})));if(m&&m.boss&&!shot){m.pc=(m.pc||0)+1;bPip();if(m.pc>=3){m.pc=0;later(.1,()=>{if(m.st==='die')return;m.bs=null;telClear();m.hy=0;m.st='go';m.wind=m.str=0;m.tr=0;m.stun=m.grog=2.8;m.cd=1;say('보스가 비틀거려요!');toast('지금 몰아치면 피해 +30%','#ffe27a');sfx('crack');bPip()})}}{const n=store.get('cTip',0);if(n<4){store.set('cTip',n+1);toast('지금 공격을 누르면 반격!','#ffe27a')}}
    if(shot){const t=nearest(D.x,D.z,16),a=t?Math.atan2(t.x-D.x,t.z-D.z):D.yaw;src.mine=true;src.t=0;src.vx=Math.sin(a)*15;src.vz=Math.cos(a)*15}
    else{for(const q of RPG.M.slice())if(q.st!=='die'&&q.st!=='in'&&Math.hypot(q.x-D.x,q.z-D.z)<q.r+(q===m?9:2.6)){hit(q,q===m?.9:.4,{kb:q===m?8:6,stun:.6,big:1,pr:1});if(q.st==='die')continue;q.st='go';q.wind=0;q.str=0;q.tr=0;q.cd=1.1;q.stun=q===m?(q.boss?1.6:2.2):.7}}
    return true}
  ulGain(3);P.gv-=(shot?14:m&&m.boss?38:m&&m.K.heavy?30:20)*(palOn('golem')?.75:1);P.inv=.30;P.rec=1;
  if(P.gv<=0){P.gv=0;P.gb=1.6;P.guard=false;D.standW=0;sfx('crack');toast('막기가 깨졌어요!','#ff9a8a');P.inv=0;return false}
  const k=Math.max(1,Math.round(d*.2*(40/(40+ST.df))));P.hp=Math.max(1,P.hp-k);num(D.x,3.0,D.z,'막음! -'+k,'#bfe0ff');palSay('golem','든든!');sfx('block');spark(5,'#bfe0ff');cam.shake=Math.max(cam.shake,.22);const a=Math.atan2(D.x-x,D.z-z);D.x+=Math.sin(a)*.35;D.z+=Math.cos(a)*.35;rhud();return true}
function hurt(d,x,z,src){
  if(P.inv>0||P.dead||run.phase!=='fight')return;if(defend(d,x,z,src))return;d=Math.max(1,Math.min(Math.round(ST.hp*.28),Math.round(d*(.9+Math.random()*.2)*(40/(40+ST.df)))));if(palUse('slime',12,'폭신!'))d=Math.max(1,Math.round(d*.7));P.hp-=d;if(P.hp<=0&&palOn('ghost')&&!run.gs){run.gs=1;P.hp=1;palHop('살았다!');P.inv=1.6;puff(D.x,D.z,8,1.3);sfx('heal')}P.inv=Math.max(P.inv,P.hp<ST.hp*.3?1.0:.65);P.chain=Math.floor(P.chain/2);run.hits=(run.hits||0)+1;ulGain(5);num(D.x,2.6,D.z,'-'+d,'#ff6a5a');sfx('hurt');cam.shake=Math.max(cam.shake,.4);const v=$('vig');v.className='';void v.offsetWidth;v.className='go';
  const a=Math.atan2(D.x-x,D.z-z);D.x+=Math.sin(a)*.25;D.z+=Math.cos(a)*.25;if(P.hp<=0){P.hp=0;P.dead=true;endAct();skClear();LATE.length=0;for(const f of FALL)if(f.m)SC.remove(f.m);FALL.length=0;nskQ.length=0;nskT=0;$('nsk').hidden=true;D.wantSit=true;run.phase='dead';sfx('lose');later(1.3,()=>{if(P.dead)result(false)})}rhud()}
const endAct=()=>{if(D.act&&(D.act.k==='a5'||D.act.k==='jninja'||D.act.k==='dig')){D.fly=null;if(SKO)SKO.mound.visible=false}D.standW=0;D.hold=0;D.bp=0;D.nx=D.ny=null;D.bdr=D.bar=0;D.spin=false;D.moveK=ST.mv;D.act=null;P.dash=null};
const UT_END=4.45,ACTS={a1:.36,a2:.36,a3:.66,a4:.56,a5:.88,spin:1.0,dash:.34,howl:.62,rain:1.0,shake:.95,gas:.60,cheer:.95,dig:1.42,ball:.55,bolt:.95,snow:.95,twist:.85,ctr:.94,ult:UT_END};
function begin(k){D.act={k,t:0,d:ACTS[k]/(k[0]==='a'?ST.hs:1),hit:0,done:new Set()};D.wantSit=false;const push=D.wantT>T0-.08,RG=k[0]==='a'&&S.job==='mage'?9.5:k[0]==='a'&&S.job==='arch'?11.5:k[0]==='a'&&S.job==='ninja'?6.5:{dash:8,ball:10,twist:10,dig:10,jwar:9,jarch:13,jmage:12}[k]||5.5,near=nearest(D.x,D.z,RG);let m=near;if(push){m=null;let bs=9;for(const q of RPG.M){if(q.st==='die'||q.st==='in')continue;const e=Math.abs(angd(Math.atan2(q.x-D.x,q.z-D.z)-D.want)),d=Math.hypot(q.x-D.x,q.z-D.z)-q.r;if(e<.75&&d<RG&&d+e*3<bs){bs=d+e*3;m=q}}}if(!m&&k[0]==='a'&&JRG())m=near;D.act.yaw=m?Math.atan2(m.x-D.x,m.z-D.z):push?D.want:D.yaw;   // 미는 방향 먼저, 그 근처 적만 자동 조준
  D.act.y0=D.yaw;if(k==='a3'&&atkN()>3)D.act.d*=.80;if(k==='a5'){const q=m?Math.hypot(m.x-D.x,m.z-D.z)-m.r-wLen*.55-.5:1.6;D.act.go=cl(q,0,4.2);D.act.x=D.x;D.act.z=D.z}if(k[0]==='a'&&S.job==='ninja')D.act.d*=.68;D.standW=k==='a3'||k==='a4'||k==='a5'||k==='spin'||k==='rain'||k==='bolt'||k==='cheer'?1:0;trH.length=0;jobBegin(D.act,m)}
/* ---------- 반격: 패링한 뒤 공격을 누르면 적을 꿰뚫고 지나가며 베기 ---------- */
/* 색 초승달(바깥) + 흰 심지(안쪽) 두 겹 */
const arcT=core=>canvasTex(256,256,x=>{x.lineCap='round';const A=(r,a,b,w,o)=>{for(let i=0;i<48;i++){const u=i/48,q=Math.sin(u*Math.PI);x.strokeStyle=`rgba(255,255,255,${o*(.25+.75*q)})`;x.lineWidth=Math.max(.4,w*Math.pow(q,.8));x.beginPath();x.arc(128,152,r,a+(b-a)*u,a+(b-a)*(u+.03));x.stroke()}};
  if(core){A(112,-2.85,-.29,11,1);A(98,-2.5,-.75,4,.7);A(121,-2.2,-.5,2.5,.8)}else{for(let i=0;i<7;i++)A(112-i*6.5,-2.9+i*.07,-.24-i*.07,15,.62-i*.075);A(122,-2.75,-.4,4,.9);A(58,-2.3,-1.0,2.5,.5)}}),arcA=arcT(0),arcB=arcT(1);
const SLASH=Array.from({length:5},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:arcB,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,fog:false}));s.visible=false;s.renderOrder=9;s.material.map=arcB;const c=new THREE.Sprite(new THREE.SpriteMaterial({map:arcA,transparent:true,depthWrite:false,depthTest:false,fog:false}));c.visible=false;c.renderOrder=8;SC.add(c,s);return{s,c,t:9,l:1,z:1}});let slI=0;
const burT=canvasTex(128,128,x=>{x.translate(64,64);const g=x.createRadialGradient(0,0,0,0,0,62);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;for(let i=0;i<10;i++){const a=i*.6283,r=i%2?60:38,w=i%2?.10:.16;x.beginPath();x.moveTo(Math.cos(a-w*2)*9,Math.sin(a-w*2)*9);x.lineTo(Math.cos(a)*r,Math.sin(a)*r);x.lineTo(Math.cos(a+w*2)*9,Math.sin(a+w*2)*9);x.fill()}x.beginPath();x.arc(0,0,15,0,7);x.fill()}),BUR=Array.from({length:8},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:burT,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,fog:false}));s.visible=false;s.renderOrder=10;SC.add(s);return{s,t:9,l:.17}});let buI=0;
function burstFx(x,y,z,k){const q=BUR[buI++%8];q.t=0;q.k=k;q.s.visible=true;q.s.position.set(x+rr(.25),y+rr(.25),z);q.s.material.rotation=Math.random()*6.28;q.s.material.color.set(atkC())}
/* 레벨 업 빛기둥, 마무리 바닥 균열 */
const waveG0=new THREE.PlaneGeometry(1,1);waveG0.rotateX(-Math.PI/2);const lvG=new THREE.CylinderGeometry(1.25,1.5,9,24,1,true);lvG.translate(0,4.5,0);const LVP=new THREE.Mesh(lvG,new THREE.MeshBasicMaterial({map:canvasTex(64,128,x=>{const g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'rgba(255,214,90,0)');g.addColorStop(.6,'rgba(255,214,90,.55)');g.addColorStop(1,'rgba(255,250,214,.95)');x.fillStyle=g;x.fillRect(0,0,64,128);x.globalCompositeOperation='destination-out';for(let i=0;i<9;i++){x.globalAlpha=.25+.5*Math.abs(Math.sin(i*2.7));x.fillRect(i*7.3,0,2+i%3*1.6,128)}}),transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending,fog:false}));LVP.visible=false;LVP.t=9;LVP.renderOrder=7;SC.add(LVP);
const crkT=canvasTex(256,256,x=>{let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;x.translate(128,128);x.lineCap='round';const g=x.createRadialGradient(0,0,0,0,0,70);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(-128,-128,256,256);for(let i=0;i<11;i++){let a=i/11*6.283+R()*.4,r=6,p=[Math.cos(a)*r,Math.sin(a)*r];const M=80+R()*42;while(r<M){const n=r+10+R()*13;a+=(R()-.5)*.55;const q=[Math.cos(a)*n,Math.sin(a)*n];x.strokeStyle='#fff';x.lineWidth=Math.max(1,9*(1-n/M));x.beginPath();x.moveTo(...p);x.lineTo(...q);x.stroke();if(R()<.4){x.lineWidth*=.5;x.beginPath();x.moveTo(...q);x.lineTo(q[0]+Math.cos(a+.9)*15,q[1]+Math.sin(a+.9)*15);x.stroke()}p=q;r=n}}}),CRK=new THREE.Mesh(waveG0,new THREE.MeshBasicMaterial({map:crkT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})),FLS=new THREE.Mesh(lvG,LVP.material.clone());CRK.visible=FLS.visible=false;CRK.t=9;SC.add(CRK,FLS);
function finFx(x,z){CRK.t=0;CRK.visible=true;CRK.position.set(x,.07,z);CRK.rotation.y=Math.random()*6.28;CRK.material.color.set(atkC());FLS.material.color.set(atkC());FLS.visible=atkT()>4;FLS.position.set(x,0,z)}
function lvFx(){for(const m of RPG.M)if(m.st!=='die'&&m.st!=='in'){const x=m.x-D.x,z=m.z-D.z,q=Math.hypot(x,z)||1;if(q<7){const k=(m.boss?1.5:9)*(1-q/9);m.vx+=x/q*k;m.vz+=z/q*k;if(!m.boss){m.stun=Math.max(m.stun,.6);if(!m.K.heavy)m.hv=4.2}}}LVP.t=0;LVP.visible=true;for(let i=0;i<3;i++)later(.16*i,()=>ringFx(D.x,D.z,2+i*1.1,i%2?'#ffffff':'#ffd24a',.55))}
function rfxStep(dt){for(const q of BUR)if(q.s.visible){q.t+=dt;const u=q.t/q.l;if(u>=1){q.s.visible=false;continue}q.s.scale.setScalar(q.k*(.45+.75*Math.sqrt(u)));q.s.material.opacity=1-u*u*u}
  if(CRK.visible){CRK.t+=dt;const u=CRK.t/.75;if(u>=1)CRK.visible=FLS.visible=false;else{const s=(3.2+.55*atkT())*2*(.55+.45*Math.min(1,u*6));CRK.scale.set(s,1,s);CRK.material.opacity=1-u*u;const v=u*2.4;if(v>=1)FLS.visible=false;else{const w=.95*(1-v*v);FLS.scale.set(w,1,w);FLS.material.opacity=.9*(1-v)}}}
  if(LVP.visible){LVP.t+=dt;const u=LVP.t/1.5;if(u>=1)LVP.visible=false;else{const w=Math.min(1,u*7)*(u>.7?(1-u)/.3:1);LVP.position.set(D.x,0,D.z);LVP.rotation.y+=dt*2.4;LVP.scale.set(w,1,w);LVP.material.opacity=.7*(1-u*u);if(Math.random()<dt*40){const a=LVP.t*9+Math.random();spawn('star',D.x+Math.sin(a)*1.4,.2,D.z+Math.cos(a)*1.4,0,4.5,0,.8,.34)}}}}
function slashFx(x,y,z,r,sz,l=.26){const q=SLASH[slI++%SLASH.length];q.t=0;q.l=l;q.z=sz;q.s.visible=true;q.s.position.set(x,y,z);q.s.material.rotation=r;const e=S.eq.w&&S.eq.w.el;q.s.material.color.set('#ffffff');q.c.visible=true;q.c.position.copy(q.s.position);q.c.material.rotation=r;q.c.material.color.set(atkC())}
function slashStep(dt){for(const q of SLASH)if(q.s.visible){q.t+=dt;const u=q.t/q.l;if(u>=1){q.s.visible=q.c.visible=false;continue}q.s.scale.setScalar(q.z*(.75+.55*(1-(1-u)**3)));q.s.material.opacity=1-u*u;q.c.scale.setScalar(q.z*(.78+.66*(1-(1-u)**3)));q.c.material.opacity=.95*(1-u*u*u)}}
function counter(){const ok=q=>q&&q.st!=='die'&&RPG.M.includes(q)&&Math.hypot(q.x-D.x,q.z-D.z)<12,m=ok(P.cm)?P.cm:nearest(D.x,D.z,11);let dx=m?m.x-D.x:Math.sin(D.yaw),dz=m?m.z-D.z:Math.cos(D.yaw),d=m?Math.hypot(dx,dz)+m.r+1.9:5.5;const R=(D.arena||99)-.4;
  if(m&&m.boss){const q=Math.hypot(dx,dz)||1,ux=dx/q,uz=dz/q,w=m.r+1.7,E=[1,-1].map(s=>[m.x+uz*s*w+ux*.5,m.z-ux*s*w+uz*.5]).sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))[0];dx=E[0]-D.x;dz=E[1]-D.z;d=Math.hypot(dx,dz)}   // 큰 보스는 옆구리로 파고들기(뒤로 가면 안 보임)
  const a=Math.atan2(dx,dz);for(let i=0;i<20&&d>1.2&&Math.hypot(D.x+Math.sin(a)*d,D.z+Math.cos(a)*d)>R;i++)d-=.4;
  for(const n of NUM)if(n.e.textContent==='패링!'){n.t=9;n.e.hidden=true}
  P.ctr=0;P.cm=null;P.combo=0;P.comboT=0;P.queue=0;P.inv=Math.max(P.inv,1.15);D.wantSit=false;D.standW=0;D.act={k:'ctr',t:0,d:ACTS.ctr,hit:0,done:new Set(),m,dist:d,yaw:a,y0:D.yaw,x:m?m.x:D.x+dx*3,z:m?m.z:D.z+dz*3,h:m?m.K.top*.5*m.k:1.2,k_:m?Math.min(2.2,m.k):1};trH.length=0;run.ctr=(run.ctr||0)+1;
  if(m){m.st='go';m.wind=m.str=0;m.tr=0;m.stun=Math.max(m.stun,1.3);m.cd=1.2}num(D.x,4.1,D.z,'반격!','#ff9a3a',true);palSay('skel','같이!');sfx('dash')}
function attack(){if(P.dead||!rpgOn||paused)return;if(BF)return;if(ULT.on){ultTap();return}if(D.act){P.queue=.25;return}if(P.ctr>0&&!D.air&&D.crouch<=0){counter();return}if(D.air||D.crouch>0)return;P.combo=P.comboT>0?P.combo%atkN()+1:1;begin('a'+P.combo);P.queue=0;if(!JRG())sfx('swing',Math.min(3,P.combo))}
function cast(n){
  const i=S.sl[n],s=SK[i],l=S.sk[i];if(P.dead||!rpgOn||paused||run.phase==='dead')return;if(!l){toast(`${s.un}레벨에 배워요`);return}if(P.cds[i]>0||(D.act&&D.act.k[0]!=='a'))return;if(D.air)return;
  if(P.mp<s.mp){toast('마나가 부족해요','#8ec5ff');return}
  P.mp-=s.mp;P.cds[i]=s.cd*ST.cd;endAct();begin(s.k);if(i<4)sfx(['whirl','dash','howl','rain'][i]);if(i===2){D.bark=0;D.barks=2}if(i===1)P.inv=Math.max(P.inv,.45);palCast();rhud()}
function potion(){if(ULT.on||P.dead||P.pcd>0||!rpgOn)return;if(!S.pot){toast('물약이 없어요');return}if(P.hp>=ST.hp){toast('체력이 가득해요');return}S.pot--;P.pcd=1.2;const h=Math.round(ST.hp*.45);P.hp=Math.min(ST.hp,P.hp+h);num(D.x,2.6,D.z,'+'+h,'#8df08a',true);sfx('drink');for(let i=0;i<5;i++)spawn('heart',D.x+rr(.6),1+Math.random(),D.z+rr(.6),0,1.2,0,.9,.3);rhud();save()}
const area=(r,arc,mul,o,x=D.x,z=D.z,yaw=D.yaw)=>{for(const m of RPG.M.slice()){if(m.st==='die'||m.st==='in')continue;const d=Math.hypot(m.x-x,m.z-z)-m.r;if(d>r)continue;if(arc<3.1&&d>.35&&Math.abs(angd(Math.atan2(m.x-x,m.z-z)-yaw))>arc)continue;hit(m,mul,o)}};
/* ---------- 평타 이펙트와 검기: 평타 단계가 오를수록 화려해짐 ---------- */
const waveG=new THREE.PlaneGeometry(1,1);waveG.rotateX(-Math.PI/2);waveG.rotateY(Math.PI);const WAVE=Array.from({length:10},()=>{const g=new THREE.Group(),a=new THREE.Mesh(waveG,new THREE.MeshBasicMaterial({map:arcA,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false})),b=a.clone(),e=a.clone();b.material=a.material.clone();e.material=a.material.clone();b.position.z=-.20;e.position.z=-.40;b.scale.setScalar(.86);e.scale.setScalar(.70);const c=new THREE.Mesh(waveG,new THREE.MeshBasicMaterial({map:arcB,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));c.position.y=.02;g.add(e,b,a,c);g.visible=false;SC.add(g);return{g,m:a.material,m2:b.material,m3:e.material,w:c.material,t:9,l:1,hit:new Set()}});let wvI=0;
function waveFx(a,mul,z){const q=WAVE[wvI++%WAVE.length];Object.assign(q,{t:0,l:.62,a,mul,z,x:D.x+Math.sin(a)*(wLen+.5),y:D.z+Math.cos(a)*(wLen+.5)});q.hit.clear();q.m.color.set(atkC());q.m2.color.copy(q.m.color);q.m3.color.copy(q.m.color);q.g.rotation.y=a;q.g.visible=true}
function waveStep(dt){for(const q of WAVE)if(q.g.visible){q.t+=dt;const u=q.t/q.l;if(u>=1){q.g.visible=false;continue}const v=15*(1-u*.45);q.x+=Math.sin(q.a)*v*dt;q.y+=Math.cos(q.a)*v*dt;q.g.position.set(q.x,1.05,q.y);q.g.scale.setScalar(q.z*1.75*(.72+.5*Math.sqrt(u)));const o=1-u*u*u;q.m.opacity=o;q.m2.opacity=.5*o*Math.min(1,u*6);q.m3.opacity=.24*o*Math.min(1,u*5);q.w.opacity=o;if(Math.random()<dt*22)spawn('star',q.x+rr(.7),1+rr(.4),q.y+rr(.7),0,.4,0,.3,.22);
  for(const m of RPG.M.slice())if(!q.hit.has(m)&&m.st!=='die'&&m.st!=='in'&&Math.hypot(m.x-q.x,m.z-q.y)<m.r+q.z*.42){q.hit.add(m);hit(m,q.mul,{kb:2.5,a:q.a,ln:2,wv:1})}}}
function atkFx(r,k,x,z){                                   // r: 베는 각도, k: 1 옆 베기, 2 내려치기, 3 마지막
  const T=atkT(),n=+D.act.k[1],last=n>=atkN(),a=D.act.k==='a4'?D.act.yaw:D.yaw;if(T>1)slashFx(x??D.x+Math.sin(a)*(wLen*.7+.7),1.15,z??D.z+Math.cos(a)*(wLen*.7+.7),r,1.5+.34*T+(last?.9:0),.17);
  if(S.job==='ninja'){if((T>3&&(T>4||n>2)||wTr().th)&&!(n===4&&D.act.hit<2)){const m=T>4?.40:T>3?.36:.26;sfx('shk');shuriFx(a,last?m*1.6:m,last?3:1);if(T>4&&last){shuriFx(a-.35,m,1);shuriFx(a+.35,m,1)}if(wTr().th&&T>3)shuriFx(a+(n%2?.16:-.16),m*.6,1)}return}if(T>3&&(T>4||n>2)&&!(n===4&&D.act.hit<2)){const s=1.7+(last?.9:0),m=T>4?.42:.38;waveFx(a,last?m*1.5:m,s);if(T>4&&last){waveFx(a-.42,m,s*.9);waveFx(a+.42,m,s*.9)}}}
function actStep(dt){
  const A=D.act,e=x=>ss(0,1,x);D.thrust=0;let hy=0,by=0,lg=0,hx=0;
  if(!A){D.headY*=1-damp(14,dt);D.bodyY*=1-damp(14,dt);D.headX+=((P.dead?.85:0)-D.headX)*damp(P.dead?4:14,dt);const G=P.guard,F=P.flick>0;D.lunge+=((G?-.10-.35*P.rec:0)-D.lunge)*damp(16,dt);D.wx+=((F?1.1:G?.30:.35)-D.wx)*damp(F?40:18,dt);D.wa+=((F?-1.1:G?1.22:0)-D.wa)*damp(F?40:20,dt);D.wy*=1-damp(12,dt);return}
  A.t+=dt;const u=Math.min(1,A.t/A.d),k=A.k,l=wLen+(k[0]==='a'?.16*(atkT()-1):0);
  if(k!=='spin'&&k!=='a4'&&k!=='twist'&&k!=='gas'&&!(k==='ult'&&A.t>1.1&&A.t<1.78))D.yaw+=angd(A.yaw-D.yaw)*damp(26,dt);
  if(k[0]==='a'&&JRG()){const o=jobAct(A,dt,u);hy=o.hy;by=o.by;lg=o.lg;hx=o.hx}
  else if((k==='a1'||k==='a2')&&S.job==='ninja'){const o=ninjaAct(A,dt,u,l);hy=o.hy;by=o.by;lg=o.lg}
  else if(k==='a1'||k==='a2'){                                    // 입에 물고 좌우로 후려치기
    const s=k==='a1'?1:-1,q=u<.32?e(u/.32):1-2*e((u-.32)/.36);hy=s*1.05*Math.max(-1,q);by=s*.85*Math.max(-1,q);lg=.25*Math.sin(u*Math.PI);D.moveK=.35;
    if(!A.hit&&u>.46){A.hit=1;area(l+1.0,1.55,1,{kb:3.2,a:D.yaw-s*.5});atkFx(s*.5,1)}}
  else if(k==='a3'){                                         // 두 발로 서서 내려치기
    const q=u<.42?-1.0*e(u/.36):-1.0+3.05*e((u-.42)/.20);D.wx=q;D.wa=.12*Math.sin(u*3);lg=u<.42?-.30*e(u/.4):.55*e((u-.42)/.2)*(1-e((u-.75)/.25));D.moveK=.01;
    if(!A.hit&&u>.56){A.hit=1;const x=D.x+Math.sin(D.yaw)*(l*.8+.5),z=D.z+Math.cos(D.yaw)*(l*.8+.5);area(l+1.45,1.0,1.95,{kb:7,big:1});ringFx(x,z,1.7,'#ffeab0',.32);puff(x,z,3,.9);cam.shake=Math.max(cam.shake,.34);sfx('slam');atkFx(1.45,2)}if(u>.8&&atkN()===3)D.standW=0}
  else if(k==='a4'){                                         // 회오리 올려 베기: 한 바퀴 반 돌며 두 번
    const q=e(cl((u-.06)/.62));D.spin=true;D.yaw=A.y0+angd(A.yaw-A.y0)*Math.min(1,u*5)+q*Math.PI*2;D.wx=1.45-.55*q;D.wa=.15;D.moveK=.25;lg=.12*Math.sin(u*Math.PI);
    const n=u>.52?2:u>.22?1:0;if(n>A.hit){A.hit=n;area(l+1.55,9,n===1?.75:1.05,{kb:n===1?1.5:6.5,big:n===2,stun:.3});ringFx(D.x,D.z,l+1.5,'#fff3cf',.26);sfx('swing',n===1?2:3);atkFx(n===1?.2:-.35,1)}if(u>.8&&atkN()===4)D.standW=0}
  else if(k==='a5'){                                         // 뛰어올라 온몸으로 내려찍기
    D.moveK=.01;D.v=0;const q=cl(u/.56),m=e(q);D.x=A.x+Math.sin(A.yaw)*A.go*m;D.z=A.z+Math.cos(A.yaw)*A.go*m;
    if(u<.56){D.air=true;D.fly=3.0*Math.sin(Math.PI*Math.pow(q,.80));D.wx=q<.70?-1.25*e(q/.4):-1.25+3.2*e((q-.70)/.30);lg=q<.7?-.35:.5;if(Math.random()<dt*40)spawn('star',D.x+rr(.4),D.y+.6+rr(.3),D.z+rr(.4),0,-.6,0,.4,.28)}
    else{D.fly=null;if(D.air){D.air=false;D.y=0;D.vy=0;D.land=1;for(const L of LEGS){neutral(L,L.p);L.down=true}}D.wx=1.95;lg=.45*(1-e((u-.75)/.25));
      if(!A.hit){A.hit=1;const x=D.x+Math.sin(A.yaw)*(l*.8+.6),z=D.z+Math.cos(A.yaw)*(l*.8+.6);area(l+.9,9,2.7,{kb:9,big:1,stun:.5},x,z);ringFx(x,z,3.4,'#ffe27a',.40);finFx(x,z);ringFx(x,z,2.2,'#ffffff',.28);puff(x,z,7,1.2);for(let i=0;i<10;i++)spawn('star',x,.5,z,rr(6),2+Math.random()*4,rr(6),.55,.36);cam.shake=Math.max(cam.shake,.62);sfx('boom');atkFx(1.5,3,x,z)}}if(u>.86)D.standW=0}
  else if(k==='spin'){                                       // 서서 회전 베기
    D.spin=true;D.wx=1.45;D.wy=0;D.moveK=.5;const v=u<.12?u/.12:u>.88?(1-u)/.12:1;D.yaw+=dt*21*v;const n=Math.floor(u*6);if(n>A.hit&&n<6){A.hit=n;area(l+1.75,9,(.70+S.sk[0]*.14)*(TR.has('spin')?.7:1),{kb:2.2,sk:1});sfx('swing',2);ringFx(D.x,D.z,l+1.6,S.eq.w&&S.eq.w.el?EL[S.eq.w.el][1]:'#fff0c0',.24);if(TR.has('spin')){ringFx(D.x,D.z,l+4.2,'#b9a0ff',.3);for(const q of foes(D.x,D.z,l+4.6)){const d=Math.hypot(q.x-D.x,q.z-D.z)||1,v=q.boss?.8:q.K.heavy?4:9*Math.min(1,d/3);q.vx=-(q.x-D.x)/d*v;q.vz=-(q.z-D.z)/d*v}}}if(u>.9)D.standW=0}
  else if(k==='dash'){D.thrust=1;hx=.12;D.v=u<.8?19*(1):6;D.g=2;D.moveK=.01;for(const m of RPG.M.slice())if(!A.done.has(m)&&m.st!=='die'&&m.st!=='in'&&Math.hypot(m.x-D.x-Math.sin(D.yaw)*.9,m.z-D.z-Math.cos(D.yaw)*.9)<m.r+1.35){A.done.add(m);hit(m,2.4+S.sk[1]*.45,{kb:5,big:1,sk:1,ln:2});if(m.st==='die'&&TR.has('dash')&&!A.rs){A.rs=1;P.cds[1]=.25;P.mp=Math.min(ST.mp,P.mp+8);num(D.x,3.2,D.z,'한 번 더!','#ffb04a',true);sfx('rare')}}if(Math.random()<dt*60){puff(D.x,D.z,1,.8);skEmit('flame',{x:D.x+rr(.3),y:.5+Math.random()*.8,z:D.z+rr(.3),l:.42,s0:1.1,s1:.3,vr:rr(5),c:pick(['#ffdf7a','#ff9a3a','#ff5a1e'])})}if(u>=1)D.v=4}
  else if(k==='ctr'){                                        // 웅크렸다가 꿰뚫고 지나가며 베고, 등 뒤에서 마무리
    const t=A.t,m=A.m;D.moveK=.01;if(m&&m.st!=='die'){A.x=m.x;A.z=m.z}
    if(t<.14){lg=-.45*e(t/.14);hx=-.15;hy=1.05*e(t/.14);by=.6*e(t/.14);D.v=0}
    else if(t<.32){const q=(t-.14)/.18;hy=1.05-2.2*e(q);by=.6-1.3*e(q);lg=.35;D.v=A.dist/.18;D.g=2;if(Math.random()<dt*60)puff(D.x,D.z,1,.9);spawn('star',D.x+rr(.3),.8+rr(.4),D.z+rr(.3),0,.3,0,.3,.24)}
    else{D.v=0;hy=-.2;D.standW=t<.84?1:0;D.spin=t>.44&&t<.60;if(t>.44){A.yaw=Math.atan2(A.x-D.x,A.z-D.z);const q=(t-.57)/.10;D.wx=t<.57?-1.05*e((t-.44)/.11):-1.05+3.1*e(q);D.wa=.1;lg=t<.57?-.35:.55*(1-e((t-.74)/.12))}else{D.wx=1.25;D.wa=-.5}}
    const cut=(mul,r,z)=>{slashFx(A.x,A.h,A.z,r,z*(2.6+A.k_*1.3));if(m)hit(m,mul,{kb:0,stun:1.2,cr:1,big:1,up:[0,.1,.75,-.5,1.35][A.hit]*Math.min(1.5,A.k_),sx:[0,-.5,.5,-.1,0][A.hit]*A.k_});sfx('swing',2)};
    if(A.hit<1&&t>.23){A.hit=1;cut(1.1,.55,1.15);for(const q of RPG.M.slice())if(q!==m&&q.st!=='die'&&q.st!=='in'&&Math.hypot(q.x-A.x,q.z-A.z)<q.r+1.9)hit(q,.9,{kb:5,stun:.8,big:1})}
    if(A.hit<2&&t>.40){A.hit=2;cut(.3,-.75,1)}if(A.hit<3&&t>.49){A.hit=3;cut(.3,2.5,1)}
    if(A.hit<4&&t>.64){A.hit=4;cut(1.6,.08,1.5);ringFx(A.x,A.z,3.2,'#ffe27a',.38);ringFx(A.x,A.z,2.0,'#ffffff',.28);puff(A.x,A.z,6,1.2);for(let i=0;i<14;i++)spawn('star',A.x,A.h,A.z,rr(6),1+Math.random()*4,rr(6),.55,.36);cam.shake=Math.max(cam.shake,.8);P.slow=.25;P.slowT=Math.max(P.slowT||0,.12);sfx('slam');for(const q of RPG.M.slice())if(q!==m&&q.st!=='die'&&q.st!=='in'&&Math.hypot(q.x-A.x,q.z-A.z)<q.r+2.6)hit(q,.9,{kb:7,stun:.8,big:1,a:Math.atan2(q.x-A.x,q.z-A.z)})}}
  else if(k==='ult'){const o=ultAct(dt);hx=o.hx;lg=o.lg}
  else if(k==='howl'){hx=-.45;D.moveK=.01;lg=-.12;if(!A.hit&&u>.22){A.hit=1;ringFx(D.x,D.z,6.8,'#bfe6ff',.5);ringFx(D.x,D.z,4.6,'#ffffff',.4);for(let i=1;i<4;i++)later(.09*i,()=>ringFx(D.x,D.z,6.8-i*.5,['','#d9b6ff','#bfe6ff','#ffe9a0'][i],.42));for(let i=0;i<20;i++){const a=i*.314;spawn('star',D.x+Math.sin(a),1.2,D.z+Math.cos(a),Math.sin(a)*11,.4,Math.cos(a)*11,.5,.42)}for(const m of RPG.M)if(Math.hypot(m.x-D.x,m.z-D.z)<7.5)m.vul=4;area(6.8,9,1.3+S.sk[2]*.30,{sk:1,kb:9,stun:1.3+S.sk[2]*.2,big:1});cam.shake=.6;if(TR.has('howl')){const k=1.3+S.sk[2]*.30;later(.75,()=>{if(P.dead)return;sfx('howl');for(let i=0;i<3;i++)later(.08*i,()=>ringFx(D.x,D.z,7.2-i*.8,['#ffb04a','#ffe9a0','#ffffff'][i],.5));cam.shake=Math.max(cam.shake,.45);area(7.2,9,k*.33,{sk:1,kb:6,stun:.7,big:1})})}}}
  else if(k==='rain'){hx=-.5;D.moveK=.01;D.wx=-.25;if(!A.hit&&u>.3){A.hit=1;D.bark=0;D.barks=2;const c=10+S.sk[3]*2;for(let i=0;i<c;i++){const m=RPG.M.filter(q=>q.st!=='die')[i%Math.max(1,RPG.M.length)],x=(m&&i%3<2?m.x:D.x)+rr(i%3<2?1.2:5.5),z=(m&&i%3<2?m.z:D.z)+rr(i%3<2?1.2:5.5);FALL.push({x,z,t:-i*.09,m:null})}}if(u>.85)D.standW=0}
  else if(SKA[k]){const o=SKA[k](A,dt,u);hy=o.hy||0;by=o.by||0;lg=o.lg||0;hx=o.hx||0}
  D.headY+=(hy-D.headY)*damp(40,dt);D.bodyY+=(by-D.bodyY)*damp(40,dt);D.headX+=(hx-D.headX)*damp(20,dt);D.lunge+=(lg-D.lunge)*damp(26,dt);
  if(k<'a3'&&k[0]==='a'&&u>.30&&u<.62&&D.v<2.4&&!D.stand)D.v=Math.max(D.v,2.2);
  if(u>=1){const w=k[0]==='a';endAct();if(w){P.ctr=0;P.comboT=.55;if(+k[1]>=atkN()){P.comboT=0;P.combo=0}if(P.hold||P.queue>0)attack()}else if(k==='ctr'&&(P.hold||P.queue>0))attack()}
}
function fallStep(dt){for(let i=FALL.length;i--;){const f=FALL[i];f.t+=dt;if(f.t<0)continue;if(!f.m){f.m=new THREE.Mesh(boneG,BONE[0].m.material);f.m.scale.setScalar(2.4);f.m.castShadow=true;SC.add(f.m);f.sp=rr(9);ringFx(f.x,f.z,1.5,'#ffe9b0',.42,1)}const y=13*(1-(f.t/.42)**1.6);f.m.position.set(f.x,Math.max(.3,y),f.z);f.m.rotation.set(f.t*9,f.sp,f.t*7);if(f.t>.42){SC.remove(f.m);FALL.splice(i,1);ringFx(f.x,f.z,1.9,'#fff2c4',.26);puff(f.x,f.z,2,1);area(1.75,9,(1.15+S.sk[3]*.20)*(f.k||1),{kb:3,big:1,sk:1},f.x,f.z,0);sfx('slam')}}}
// 원거리 공격은 온 전장에서 한 번에 한 마리만: 평소엔 다가와서 때리고, 차례(m.sh)가 오면 쏨
const RS=m=>m.K.shot&&(m.K.shot.root||m.sh),mrg=m=>m.K.shot&&!RS(m)?1.35*(m.boss?1.55:1):m.rg;
const FAN=m=>{const q=m.K.shot,n=m.boss?3:1,w=m.boss?.38:q.spread||.3;return Array.from({length:n},(_,i)=>m.ta+(i-(n-1)/2)*w)};
const fanG=new THREE.PlaneGeometry(1,1);fanG.rotateX(-Math.PI/2);fanG.translate(0,0,.5);const FANP=Array.from({length:5},()=>{const q=new THREE.Mesh(fanG,new THREE.MeshBasicMaterial({color:'#ff4a3a',transparent:true,depthWrite:false,fog:false}));q.visible=false;SC.add(q);return{q,t:9,l:1}});   // 여러 갈래 탄의 길 예고
function fanFx(m,A,l){A.forEach((a,i)=>{const o=FANP[i];if(!o)return;o.t=0;o.l=l;o.q.visible=true;o.q.position.set(m.x+Math.sin(a)*m.r,.06+i*.004,m.z+Math.cos(a)*m.r);o.q.rotation.y=a})}
function monStep(dt){
  P.sc=Math.max(0,(P.sc||0)-dt);turns(dt);telStep(dt);padStep(dt);let busy=0;for(const m of RPG.M)if(!m.boss&&(m.st==='wind'||m.st==='hit'))busy++;
  for(const o of FANP)if(o.q.visible){o.t+=dt;const u=o.t/o.l;if(u>=1)o.q.visible=false;else{o.q.scale.set(.95,1,9*Math.min(1,u*2.2));o.q.material.opacity=.22+.22*u}}
  for(const m of RPG.M.slice()){
    m.tm+=dt;if(m.frz>0){m.frz-=dt;m.tm-=dt}m.ph+=dt*(m.frz>0?0:m.slow>0?.5:1);const p=m.g.position;
    if(m.st==='in'){const s=Math.min(1,m.tm*2.6);m.g.scale.setScalar(m.k*s*(1.7-.7*s));if(s>=1){m.st='go';m.tm=0}}
    if(m.st==='die'){const s=Math.max(0,1-m.tm*3.2);if(m.f){m.an(m.ph,m,dt);m.bar.forEach(b=>b.visible=false);if(m.crown)m.crown.visible=false;if(m.tm>.55)removeMon(m);continue}m.g.scale.set(m.k*s*(1+m.tm),m.k*s,m.k*s*(1+m.tm));m.g.rotation.z=m.tm*3;m.bar.forEach(b=>b.visible=false);if(m.tm>.32)removeMon(m);continue}
    if(m.burn>0){const b=m.burn;m.burn-=dt;if(Math.floor(b*1.6)>Math.floor(m.burn*1.6))hit(m,.18,{dot:1,kb:0});if(Math.random()<dt*13)spawn('fire',m.x+rr(m.r*.8),.3+Math.random()*m.K.top*m.k*.6,m.z+rr(m.r*.8),0,1.5,0,.42,.55*Math.min(1.6,m.k));if(m.st==='die')continue}
    m.slow=Math.max(0,m.slow-dt);m.stun=Math.max(0,m.stun-dt);m.fl=Math.max(0,m.fl-dt*7);m.wet=Math.max(0,(m.wet||0)-dt);m.vul=Math.max(0,(m.vul||0)-dt);m.lag=Math.max(0,(m.lag||0)-dt);if(m.boss&&!m.bs)m.bc=(m.bc??3)-dt;if(m.grog>0&&(m.grog-=dt)<=0)bPip();const dx=D.x-m.x,dz=D.z-m.z,d=Math.hypot(dx,dz),a=Math.atan2(dx,dz),sp=m.K.sp*(m.boss?.8:1)*(m.slow>0?.5:1)*(m.fs||1);let mv=0;
    if(m.sleep){if(run.phase==='fight'&&!RPG.M.some(q=>!q.sleep&&q.st!=='die'))m.aw=(m.aw||0)+dt;else m.aw=0;m.g.rotation.z=m.aw>2?Math.sin(m.aw*34)*.05:0;if(d<3.4||m.hp<m.mh||m.aw>3.6){m.sleep=0;m.g.rotation.z=0;m.cd=.25;sfx('crack');cam.shake=Math.max(cam.shake,.3);num(m.x,m.K.top*m.k,m.z,'!','#ffd34d',true)}}
    if(m.K.tele&&m.st==='go'&&m.stun<=0&&!m.boss){m.tl=(m.tl??2+Math.random()*3)-dt;if(m.tl<.35&&m.tl>0)m.fade=Math.max(.05,m.tl/.35);else if(m.tl<=0){m.tl=4+Math.random()*3;const b=D.yaw+Math.PI+rr(.9);m.x=D.x+Math.sin(b)*2.3;m.z=D.z+Math.cos(b)*2.3;m.vx=m.vz=0;m.yaw=b+Math.PI;m.fade=.1;m.cd=Math.max(m.cd,.45);puff(m.x,m.z,3,.8)}else m.fade=Math.min(1,(m.fade??1)+dt*2.5)}else if(m.fade<1)m.fade=Math.min(1,m.fade+dt*6);
    if(m.stun<=0&&m.st!=='in'&&!P.dead&&!m.sleep){
      if(m.bs){m.bt+=dt;if(m.bs(m,m.bt,dt,m.ba)){m.bs=null;m.st='go';m.tm=0;m.wind=m.str=0;m.tr=0;m.hy=0;m.cd=1.0+Math.random()*.5}}
      else if(m.st==='go'){m.cd-=dt*(m.lag>0?.7:1)*(m.fs?1.3:1)*(m.boss&&m.hp<m.mh*.5?1.33:1);if(m.K.shot&&!m.K.shot.root&&!m.sh&&P.sc<=0&&m.cd<.9&&d>3.2&&!SHOT.some(q=>!q.mine)){m.sh=1;P.sc=(m.boss?5.5:4.4)+rr(.8)}if(m.sh&&!m.boss&&d<2.9)m.sh=0;m.yaw+=angd(a-m.yaw)*damp(7,dt);const reach=mrg(m)+m.r*.5;
        if(m.far){mv=circle(m,d,a,sp,dt);m.cd=Math.max(m.cd,.35)}else if(d>reach*(RS(m)?.9:.85)){mv=1;m.vx+=Math.sin(m.yaw)*sp*dt*9;m.vz+=Math.cos(m.yaw)*sp*dt*9}else if(RS(m)&&d<4){mv=.8;m.vx-=Math.sin(a)*sp*dt*7;m.vz-=Math.cos(a)*sp*dt*7}
        if(m.boss&&m.cd<=0&&m.bc<=0&&d<11&&BSP[m.t]){m.bs=BSP[m.t];m.bt=0;m.ba={};m.bc=m.hp<m.mh*.5?4:5.5;m.sh=0;m.st='go';m.tr=0}
        else if(m.cd<=0&&!m.boss&&busy>=turnN()&&!m.sh)m.cd=.2+Math.random()*.25;
        else if(m.cd<=0&&d<reach+(RS(m)?0:.3)&&!(m.fade<.7)&&!(m.tl<.35)){m.st='wind';m.ta=a;m.cue=0;m.tm=0;m.sp_=m.boss&&!m.sh&&Math.random()<.5;busy++;m.wt=m.boss?(m.sp_?1.0:.72):m.sh?.8:m.K.heavy?.75:.52;if(m.sh&&!m.boss)fanFx(m,[a],m.wt);if(m.boss&&m.sh&&!m.sp_){m.tr=0;m.wt=.85;fanFx(m,FAN(m),m.wt)}else if(m.boss){m.tx=m.sp_?m.x:D.x;m.tz=m.sp_?m.z:D.z;m.tr=m.sp_?5.2:2.5;ringFx(m.tx,m.tz,m.tr,'#ff4a3a',m.wt,1)}else if(m.K.shot&&m.K.shot.root){m.tx=D.x;m.tz=D.z;m.tr=1.35;m.wt=.85;ringFx(m.tx,m.tz,m.tr,'#b7e04a',m.wt,1)}else if(m.K.heavy&&!RS(m)){m.tx=m.x+Math.sin(a)*1.4;m.tz=m.z+Math.cos(a)*1.4;m.tr=1.7;ringFx(m.tx,m.tz,m.tr,'#ff6a4a',m.wt,1)}}}
      else if(m.st==='wind'){m.wind=Math.min(1,m.tm/m.wt);if(!m.boss&&!m.sh&&m.tm<m.wt-.2)m.ta=a;if(!m.boss&&!m.K.heavy)m.yaw+=angd(a-m.yaw)*damp(5,dt);if(!m.cue&&!(m.K.shot&&m.K.shot.root)&&m.tm>=m.wt-(m.K.dash?.07:.17)){m.cue=1;if(d<mrg(m)+m.r+3||m.sh){sfx('cue');const y=m.K.eye*m.k;spawn('star',m.x+dx/d*m.r*.8,y,m.z+dz/d*m.r*.8,0,.2,0,.26,1.25*Math.min(1.6,m.k))}}if(m.tm>=m.wt){m.cue=0;m.st='hit';m.tm=0;m.did=0}}
      else if(m.st==='hit'){m.wind=Math.max(0,m.wind-dt*9);m.str=Math.sin(Math.min(1,m.tm/.28)*Math.PI);
        if(!m.did&&m.tm>.09){m.did=1;if(m.sh&&!(m.boss&&m.sp_)){const q=m.K.shot;for(const u of FAN(m))shoot(m,u,q.sp||6.2,q.kind);sfx(q.kind==='web'?'swing':'fire',1)}else if(m.tr){ringFx(m.tx,m.tz,m.tr,'#ffcf9a',.3);puff(m.tx,m.tz,5,1.1);sfx('slam');if(m.K.shot&&m.K.shot.root)rootFx(m.tx,m.tz);cam.shake=Math.max(cam.shake,.35);if(Math.hypot(D.x-m.tx,D.z-m.tz)<m.tr+.2&&D.y<.7)hurt(m.at*(m.sp_?1.25:1),m.x,m.z,m);}
          else{const w=m.K.dash||5;m.vx+=Math.sin(m.yaw)*w;m.vz+=Math.cos(m.yaw)*w;if(m.K.dash)m.dsh=.26;else if(d<mrg(m)+m.r+.35&&D.y<.7)hurt(m.at,m.x,m.z,m)}}
        if(m.dsh>0){m.dsh-=dt;if(d<m.r+1.05&&D.y<.7){m.dsh=0;hurt(m.at,m.x,m.z,m)}}
        if(m.tm>.32){m.st='go';m.sh=0;m.tm=0;m.str=0;m.tr=0;m.cd=(m.boss?1.0:.9)+Math.random()*.9;if(m.boss&&m.hp<m.mh*.5&&!m.call){m.call=1;say('부하를 부른다!');for(let i=0;i<3;i++)spawnMon(m.t==='dragon'||m.t==='golem'?pick(THEME[run.theme].m):m.t,m.x+rr(3),m.z+rr(3))}}}
    }else if(m.stun>0){m.wind*=.8;if(m.stun>.4&&!(m.frz>0)&&Math.random()<dt*6)spawn('star',m.x+rr(.4),2*m.k,m.z+rr(.4),0,.3,0,.4,.2)}
    m.mv+=(mv-m.mv)*damp(8,dt);const fr=Math.exp(-dt*(mv?8:6));m.x+=m.vx*dt;m.z+=m.vz*dt;m.vx*=fr;m.vz*=fr;
    for(const n of RPG.M)if(n!==m&&n.st!=='die'){const x=m.x-n.x,z=m.z-n.z,q=Math.hypot(x,z)||.01,w=(m.r+n.r)*.92;if(q<w){const f=(w-q)*.5*(m.boss?.1:1);m.x+=x/q*f;m.z+=z/q*f}}
    {const w=m.r+.55;if(d<w&&d>.01&&D.y<.7&&D.y>-.3&&!(D.act&&(D.act.k==='dash'||D.act.k==='ctr'))){m.x-=dx/d*(w-d)*.7;m.z-=dz/d*(w-d)*.7}}
    const R0=Math.hypot(m.x,m.z);if(R0>D.arena){m.x*=D.arena/R0;m.z*=D.arena/R0}if(PARK.visible)for(const h of HIT){const x=m.x-h.x,z=m.z-h.z,q=Math.hypot(x,z)||.01;if(q<h.r+m.r*.7){m.x=h.x+x/q*(h.r+m.r*.7);m.z=h.z+z/q*(h.r+m.r*.7)}}
    p.set(m.x,(m.boss&&m.K.fly?-1.7:0)+(m.hy||0),m.z);if(m.hv!=null){m.hv-=27*dt;m.hy=(m.hy||0)+m.hv*dt;if(m.hy<=0){m.hy=0;m.hv=null;m.sq=.17;puff(m.x,m.z,2,.6)}}if(m.sq>0&&!(m.flat>0)&&m.st!=='in'){m.sq=Math.max(0,m.sq-dt);const f=Math.sin(m.sq/.17*Math.PI);m.g.scale.set(m.k*(1+.26*f),m.k*(1-.34*f),m.k*(1+.26*f))}if(m.boss){const cx=CAM.position.x-D.x,cz=CAM.position.z-D.z,L=Math.hypot(cx,cz)||1,u=((m.x-D.x)*cx+(m.z-D.z)*cz)/L,h=Math.abs((m.x-D.x)*cz-(m.z-D.z)*cx)/L,o=u>.4&&h<m.r+.7&&!ULT.on?.30:1;if(o<1||m.op_<1){m.op_=(m.op_??1)+(o-(m.op_??1))*damp(9,dt);if(m.op_>.985&&o===1)m.op_=1;m.g.traverse(q=>{if(q.isMesh&&q.material.userData.oc)q.material.opacity=q.material.userData.oc*m.op_})}}
    if(m.boss)m.g.rotation.z=m.grog>0?.30*Math.min(1,m.grog*3)*Math.min(1,(2.8-m.grog)*5)+.05*Math.sin(m.grog*9):0;m.g.rotation.y=m.yaw+(m.stun>0&&!(m.frz>0)?Math.sin(m.ph*30)*.12:0);m.an(m.ph,m,dt);if(m.crown&&m.f){fluidSurf(m.f,.60,0,1,0,va);m.crown.position.set(va.x,va.y-.04,va.z);m.crown.rotation.set((va.z-m.f.c[2])*.5,0,-(va.x-m.f.c[0])*.5+.08*Math.sin(m.ph*5))}
    for(const q of m.mats){q.emissive.set(m.fl>0?'#ffffff':m.wind>.5&&!(m.frz>0)?'#a02010':m.slow>0?'#1668c8':m.burn>0?'#ff5a10':'#000');q.emissiveIntensity=m.fl>0?m.fl*.42:m.wind>.5&&!(m.frz>0)?m.wind*.6:m.slow>0?.62:m.burn>0?.30+.10*Math.sin(m.ph*22):m.wind*.6}
    const sb=!m.boss&&m.hp<m.mh&&m.st!=='in',y=(m.K.top+.18)*m.k,bw=m.et?1.9:1.1;m.bar[0].visible=m.bar[1].visible=sb;if(sb){va.set(1,0,0).applyQuaternion(CAM.quaternion).multiplyScalar(-bw/2);m.bar[0].position.set(m.x+va.x,y,m.z+va.z);m.bar[1].position.copy(m.bar[0].position);m.bar[0].scale.set(bw,m.et?.20:.15,1);m.bar[1].scale.set(Math.max(.01,bw*m.hp/m.mh),m.et?.15:.11,1)}
  }
  for(let i=SHOT.length;i--;){const s=SHOT[i],p=s.s.position;s.t+=dt;p.x+=s.vx*dt;p.z+=s.vz*dt;s.s.material.rotation+=dt*6;if(s.s.h){if(s.mine&&!s.blue){s.blue=1;const n=fireball(true);n.position.copy(p);n.scale.copy(s.s.scale);n.f.position.y=.08-p.y;SC.remove(s.s);SC.add(n);s.s=n}const g=s.s;g.h.rotation.y=Math.atan2(s.vx,s.vz);g.h.scale.set(1+.07*Math.sin(s.t*31),1+.07*Math.sin(s.t*27+1),.88+.16*Math.sin(s.t*19));g.h.children[0].rotation.z=s.t*3;if(Math.random()<dt*16)spawn(s.mine?'star':'fire',p.x-s.vx*.10+rr(.12),p.y+rr(.14),p.z-s.vz*.10+rr(.12),0,.5,0,.34,.26)}let k=s.t>3.2;if(s.mine){const m=RPG.M.find(q=>q.st!=='die'&&q.st!=='in'&&Math.hypot(q.x-p.x,q.z-p.z)<q.r+.5);if(m){hit(m,2.2,{kb:6,stun:1.2,big:1,pr:1,a:Math.atan2(s.vx,s.vz)});k=true}}else if(Math.hypot(p.x-D.x,p.z-D.z)<(P.guard?1.15:.75)&&D.y<.9&&P.inv<=0&&!P.dead){const h0=P.hp;hurt(s.at,p.x-s.vx,p.z-s.vz,s);if(s.web&&!s.mine&&!P.guard&&P.hp<h0){P.web=1.8;toast('거미줄에 걸려 느려졌어요')}k=!s.mine}if(k){SC.remove(s.s);s.s.material.dispose();SHOT.splice(i,1)}}
  for(const q of RPOOL)if(q.a.visible){q.t+=dt;const u=q.t/q.l;if(u>=1){q.a.visible=q.b.visible=false;continue}if(q.warn){q.a.scale.setScalar(q.r);q.b.scale.setScalar(Math.max(.01,q.r*u));q.a.material.opacity=.9;q.b.material.opacity=.30}else{const s=q.r*(1-(1-u)**3);q.a.scale.setScalar(s);q.b.scale.setScalar(s);q.a.material.opacity=(1-u)*.95;q.b.material.opacity=(1-u)*.16}}
}

/* ========== 22. 스테이지 ========== */
const THEME=[
  {n:'햇살 숲',m:['slime','mush','bee','slime'],park:1,sky:'#ffffff',fog:HAZE,tint:[1,1,1],sun:['#fff0d6',3],hemi:1.75,f:[1.02,1,1],ar:24},
  {n:'노을 숲',m:['spider','treant','bat','mush'],park:1,sky:'#ffb48a',fog:'#e8b490',tint:[1.05,.80,.62],sun:['#ffb070',2.7],hemi:1.2,f:[.98,.70,.82],ar:24},
  {n:'달빛 던전',m:['skel','ghost','mimic','bat','golem'],sky:'#1a2240',fog:'#161b30',tint:[.85,.92,1.15],sun:['#a8c0ff',2.0],hemi:.95,f:[.62,.72,.80],ar:18.5,cool:1},
  {n:'용암 동굴',m:['imp','sala','slime','golem','imp'],sky:'#3a120a',fog:'#2c0f0a',tint:[1.05,.85,.78],sun:['#ffb88a',2.4],hemi:.9,f:[.85,.62,.62],ar:18.5,lava:1}];
const HEMI=SC.children.find(c=>c.isHemisphereLight),run={stage:1,wave:0,waves:3,theme:0,phase:'none',t:0,got:[],kills:0};
function setTheme(i){
  const t=THEME[i];if(!t.park&&DUN.late)DUN.late();run.theme=i;PARK.visible=!!t.park;HILLM[0].color.set(i===1?'#dba98a':'#bfdcc0');DUN.visible=!t.park;if(DUN.tn)DUN.tn.forEach((m,i)=>m.color.set(t.lava?['#e0b09a','#c9917c','#f0c0a8','#ffffff'][i]:'#ffffff'));D.arena=t.ar;SKY.material.color.set(t.sky);SC.fog.color.set(t.fog);SC.fog.near=t.park?24:14;SC.fog.far=t.park?92:62;GR.uFogC.value.set(t.fog);TH.uStone.value=t.park?0:1;TH.uLava.value=t.lava?1:0;TH.uTint.value.setRGB(...t.tint);DL.color.set(t.sun[0]);DL.intensity=t.sun[1];HEMI.intensity=t.hemi;
  furU.uSunC.value.set(...(t.cool?[.80,.90,1.05]:t.lava?[1.05,.82,.66]:[1,.93*(i?.86:1),.81*(i?.74:1)])).multiplyScalar(t.f[0]);furU.uSky.value.setRGB(.66,.685,.72).multiplyScalar(t.f[1]);furU.uGnd.value.setRGB(.53,.515,.47).multiplyScalar(t.f[2]);if(t.lava)furU.uGnd.value.setRGB(.55,.30,.16);envK=[.85,.70,.42,.45][i]}
function clearField(){jobClear();ultStop();palClear();bossClear();skClear();$('nsk').hidden=true;nskT=0;nskQ.length=0;LATE.length=0;gooClear();for(const q of RTS)q.g.visible=false;for(const m of RPG.M.slice())removeMon(m);for(let i=LOOT.length;i--;)killLoot(i);for(const s of SHOT)SC.remove(s.s);SHOT.length=0;for(const f of FALL)if(f.m)SC.remove(f.m);FALL.length=0;for(const q of RPOOL)q.a.visible=q.b.visible=false;for(const o of FANP)o.q.visible=false;for(const o of SLASH)o.s.visible=o.c.visible=false;for(const o of BUR)o.s.visible=false;LVP.visible=CRK.visible=FLS.visible=false;for(const o of WAVE)o.g.visible=false;for(const n of NUM){n.t=9;n.e.hidden=true}trH.length=0;TRAIL.visible=false}
function rpgStart(st){
  audio();start('free');keepWarm();$('pop').className='';rpgOn=true;show('play',true);show('rpg',true);$('play').classList.add('rp');$('play').classList.remove('fr');document.body.classList.remove('fr');run.stage=st||S.st;run.wave=0;run.got=[];run.hits=0;run.maxC=0;run.sec=0;run.g0=S.g;run.phase='ready';run.t=1.3;clearField();setTheme(Math.floor((run.stage-1)/3)%4);
  Object.assign(P,{bf:0,cds:Array(16).fill(0),pcd:0,inv:0,combo:0,comboT:0,chain:0,hold:false,dead:false,hitS:0,slow:1,queue:0,gHold:false,guard:false,gT:-9,gv:100,gb:0,ctr:0,cm:null,flick:0,rec:0});guardOff();wear();P.hp=ST.hp;P.mp=ST.mp;endAct();D.fly=null;D.air=false;D.y=0;D.vy=0;cam.mode='rpg';cam.yaw=Math.PI;cam.pit=.74;cam.zoom=JRG()?1.16:1;camInit=true;D.x=0;D.z=-3;for(const L of LEGS){neutral(L,L.p);L.down=true}
  bossClear();run.boss=null;run.el=null;run.gs=0;run.pw=0;run.lgd=0;run.jk=0;run.gw=null;run.last=null;run.fr=null;bPip();run.bossS=run.stage%3===0;run.elite=elitePlan();warmStage();$('boss').hidden=true;$('res').hidden=true;$('play').classList.remove('done');show('pauseB',true);$('shopTip').hidden=true;$('stg').textContent=`${run.stage}단계 ${THEME[run.theme].n}`;say(`${run.stage}단계`,true);skillUI();rhud();music(true);if(jobNeed())openJob()}
const B_IN=()=>{const b=run.boss;if(b)b.g.traverse(q=>{if(q.isMesh&&q.material&&!q.material.userData.oc){q.material.userData.oc=q.material.opacity;q.material.transparent=true}})};
function wave(){
  run.wave++;const s=run.stage,t=THEME[run.theme],b=run.bossS&&run.wave===run.waves,n=b?3:3+Math.min(5,Math.floor((s+run.wave*2-1)/2)),mix=s>12&&t.park?[...t.m,'golem','imp','dragon']:t.m;
  const at=()=>{let x,z,k=0;do{const a=Math.random()<.78?Math.PI/2+rr(1.5):Math.random()*6.283,r=6+Math.random()*4;x=D.x+Math.cos(a)*r;z=D.z+Math.sin(a)*r;k++}while(k<30&&(Math.hypot(x,z)>D.arena-1||(PARK.visible&&HIT.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+1))));return[cl(x,-D.arena,D.arena),cl(z,-D.arena,D.arena)]};
  if(b){const B_=BOSS[run.theme][Math.floor((s-1)/12)%2];run.boss=spawnMon(B_[0],...at(),B_);$('boss').hidden=false;$('bossN').textContent=B_[1];say(`${B_[1]} 등장!`);sfx('boom');later(.25,()=>sfx('roar'));B_IN();if(innerHeight>480)$('nsk').style.top='calc(env(safe-area-inset-top) + 168px)';cam.shake=.6}
  else if(run.wave>1)say('몬스터가 더 온다!');
  if(run.wave>1&&palOn('mush')&&P.hp<ST.hp){const h=Math.round(ST.hp*.05);P.hp=Math.min(ST.hp,P.hp+h);palHop('+'+h)}
  if(!b&&run.wave<3&&!store.get('gTip',0)&&s<4){later(1.4,()=>toast(run.wave<2?'막기를 누르고 있으면 덜 아파요':'적이 번쩍일 때 막기를 누르면 패링!','#ffe27a'));if(run.wave===2)store.set('gTip',1)}
  for(let i=0;i<n;i++)later(i*.17,()=>{if(run.phase==='fight')if(!i&&!b&&run.elite&&run.elite.w===run.wave)spawnMon(run.elite.t,...at(),null,run.elite.ab);else spawnMon(pick(mix),...at())});run.spawnT=n*.17+.3;rhud()}
function result(win){
  run.phase=win?'clear':'dead';const e=$('res');e.hidden=false;P.hold=false;guardOff();joyOff();$('play').classList.add('done');show('pauseB',false);$('toast').className='';$('resT').textContent=win?`${run.stage}단계 클리어!`:'바오가 지쳤어요';
  if(win)for(let i=LOOT.length;i--;)if(LOOT[i].k==='item'){const v=LOOT[i].v;regLook(v);if(junkIt(v)){S.g+=price(v);run.jk++}else{S.bag.push(v);run.got.push(v)}killLoot(i)}
  if(win&&run.bossS&&!S.lf&&!S.pk&&run.stage>=6)S.pk=pickThree();
  const lgd=run.got.filter(i=>i.r===4&&S.bag.includes(i)),up=[...lgd,...Object.keys(SLOT).map(k=>S.bag.filter(i=>i.s===k&&!lgd.includes(i)&&btr(i)).sort((a,b)=>worth(b)-worth(a))[0]).filter(Boolean)];
  if(win)run.gw??=Math.max(0,S.g-run.g0);$('resS').innerHTML=win?`<b class="rk r${run.rk}">${run.rk}</b><span>최고 ${run.maxC}콤보, 맞은 횟수 ${run.hits}번, ${Math.round(run.sec)}초<br>골드 +${run.gw}${run.rk==='B'?'':` (${run.rk} 보너스 포함)`}${run.jk?`<br>약한 장비 ${run.jk}개는 바로 팔았어요`:''}</span>`:S.pot>0?`물약이 ${S.pot}개 남아 있어요. 체력바가 줄면 눌러 주세요`:run.parry?'막기를 누르고 있으면 덜 아파요':'적이 번쩍일 때 막기를 누르면 튕겨 낼 수 있어요';
  $('resG').innerHTML=(win?frCard():'')+(win&&S.pk?pkCards():up.slice(0,3).map(i=>{const o=S.eq[i.s],k=i.s==='w'||i.s==='n'?'at':'hp',d=Math.round((i[k]||0)*upK(i)-(o?(o[k]||0)*upK(o):0));return`<button data-w="${i.id}" class="${i.u?'lgd':''}">${ico(i.s,i.r,i.m)}<span>${nm(i)}<small>${i.u?TRT[i.u].d:d>0?`${STN[k]} +${d}`:'더 좋은 옵션'}</small></span><em>입기</em></button>`}).join(''));e.classList.toggle('pk',win&&!!S.pk);$('resN').textContent=win?'다음 단계':'다시 도전';$('resP').hidden=win||run.stage<2;save();if(jobNeed()&&$('jobP').hidden)later2(win?900:500,()=>{if(!$('res').hidden&&jobNeed())openJob(()=>{if(!$('res').hidden)result(run.phase==='clear')})})}
const later2=(ms,f)=>window.MANUAL?later(ms/1000,f):setTimeout(f,ms);
function nextStage(){rpgStart(S.st)}
function rpgLeave(){guardOff();run.elite=null;P.guard=false;clearField();rpgOn=false;P.hold=false;P.dead=false;endAct();D.act=null;D.stand=0;D.arena=0;D.moveK=1;for(const k of['headY','headX','bodyY','lunge','wa','wy','thrust'])D[k]=0;setWeapon(null);setTheme(0);D.arena=0;$('play').classList.remove('rp','done');show('pauseB',true);show('rpg',false);music(false);save();cam.shake=0}
const WARM=[];function warmStage(){const t=THEME[run.theme],s=run.stage,L=new Set(s>12&&t.park?[...t.m,'golem','imp','dragon']:t.m);WARM.length=0;WARM.push(['@'],['$']);for(const k of L)WARM.push([k,MON[k].c[run.theme]]);if(run.bossS){const b=BOSS[run.theme][Math.floor((s-1)/12)%2];WARM.push([b[0],b[2]])}if(S.pal)WARM.push([S.pal,MON[S.pal].c[S.fr[S.pal].c],S.fr[S.pal].c===3])}
const warmOne=()=>{const w=WARM.shift();if(!w)return;let o;GB.dl=performance.now()+5;if(w[0]==='$'){GB.dl=1e15;if(!SKO){skMesh();try{R.compile(SC,CAM)}catch(e){}}return}if(w[0]==='@'){try{ultMesh()}catch(e){if(e!==GB){GB.dl=1e15;throw e}WARM.unshift(w)}GB.dl=1e15;return}try{o=MON[w[0]].mk(w[1],w[2]??run.theme===3)}catch(e){if(e!==GB){GB.dl=1e15;throw e}WARM.unshift(w)}GB.dl=1e15;if(!o)return;try{R.compile(o.g,CAM,SC)}catch(e){}o.g.traverse(q=>{if(q.isMesh)q.material.dispose()})};
const rpgTime=dt=>{if(P.slowT>0&&(P.slowT-=dt)<=0)P.slow=1;if(P.hitS>0){P.hitS-=dt;return dt*.06}return dt*P.slow};
function rpgInput(i){P.in=i;if(i.m>.1){D.want=Math.atan2(i.x,i.z);D.wantT=T0}if(P.dead||run.phase==='none')return{x:0,z:0,m:0};if(ULT.on){const A=ULT.a;if(A.u===3)A.in=i;if(A.u===2&&!ultCine()&&!A.sl)return{x:i.x,z:i.z,m:Math.min(i.m,.66)};return{x:0,z:0,m:0}}if(D.act&&D.act.k!=='spin'&&(JRG()||!(D.act.k==='a1'||D.act.k==='a2')))return{x:0,z:0,m:0};return i}
function rpgStep(dt){
  if(!rpgOn)return;TH.uTT.value=T0;for(let i=LATE.length;i--;){const l=LATE[i];if(l&&(l.t-=dt)<=0){LATE.splice(i,1);l.f()}}for(let i=0;i<FLAME.length;i++)FLAME[i].scale.setScalar(2.1+.35*Math.sin(T0*9+i*1.7)+.2*Math.sin(T0*23+i));
  for(let i=0;i<16;i++)P.cds[i]=Math.max(0,P.cds[i]-dt);P.pcd=Math.max(0,P.pcd-dt);P.inv=Math.max(0,P.inv-dt);P.queue=Math.max(0,(P.queue||0)-dt);if(!D.act)P.comboT=Math.max(0,P.comboT-dt);P.chainT-=dt;if(P.chainT<=0)P.chain=0;P.mp=Math.min(ST.mp,P.mp+dt*(3+S.lv*.25));
  guardStep(dt);if(P.hold&&!D.act&&!P.guard)attack();if(P.hold&&ULT.on&&ULT.a.u===2)ultTap();P.web=Math.max(0,(P.web||0)-dt);if(!D.act&&!P.guard)D.moveK=ST.mv*(P.web>0?.5:1);actStep(dt);trailStep(P.flick>0||D.act&&(D.act.k[0]==='a'||D.act.k==='spin'||D.act.k==='dash'||D.act.k==='ctr'||D.act.k==='ult'&&(D.act.u===1?D.act.t>U1.go&&D.act.t<U1.end:!D.act.u&&D.act.t>2.3&&D.act.t<2.8)));slashStep(dt);waveStep(dt);pjStep(dt);rfxStep(dt);skStep(dt);if(nskT>0&&(nskT-=dt)<=0){$('nsk').hidden=true;if(nskQ.length)newSkill(nskQ.shift())}if(!(ULT.on&&ultFrz()))monStep(dt);ultStep(dt);gooStep(dt);rootStep(dt);fallStep(dt);lootStep(dt);numStep(dt);
  const n=nearest(D.x,D.z,9);D.watch=BF?{x:BF.m.x,y:.7,z:BF.m.z}:ULT.on?(ULT.a.u?ULT.a.look||null:ULT.a.t>UT.rain?CAM.position:null):n&&!D.act?{x:n.x,y:.8,z:n.z}:null;if(P.dead)D.watch=null;
  if(run.phase==='ready'){run.t-=dt;warmOne();if(run.t<=0&&!WARM.length){run.phase='fight';wave()}}
  else if(run.phase==='fight'){run.sec+=dt;if(!ultCine())run.spawnT-=dt;if((!ULT.on||ULT.a.u===2&&!ultCine()&&run.wave<run.waves)&&run.spawnT<=0&&!RPG.M.length&&!P.dead){if(run.wave<run.waves)wave();else{run.phase='clear';D.happy=6;$('boss').hidden=true;sfx('end');say('클리어!',true);S.st=run.stage+1;S.top=Math.max(S.top,S.st);{const k=run.hits>9?0:(run.hits<=2?2:run.hits<=6?1:0)+(run.maxC>=50?2:run.maxC>=20?1:0)+(run.sec<=(run.bossS?70:42)?1:0);run.rk=k>=5?'S':k>=3?'A':'B'}const e=Math.max(0,S.g-run.g0),b=8+run.stage*5+Math.round(e*({S:.3,A:.15}[run.rk]||0));run.bon=b;S.g+=b;save();rhud();bfStart(run.lgd?3.1:1.9)}}}
  else if(run.phase==='dead'&&!run.lostD){run.lost=0;run.lostD=true}
  if(run.phase!=='dead')run.lostD=false;
  {const e=$('arr');let far=null,any=false;for(const m of RPG.M){if(m.st==='die')continue;va.set(m.x,1,m.z).project(CAM);if(Math.abs(va.x)<.95&&Math.abs(va.y)<.92)any=true;else if(!far||m.boss)far=m}
   e.hidden=any||!far||run.phase!=='fight';if(!e.hidden){const ex=far.x-D.x,ez=far.z-D.z,sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),a=Math.atan2(ex*cy-ez*sy,-ex*sy-ez*cy),R1=Math.min(innerWidth,innerHeight)*.40;e.style.transform=`translate(${innerWidth/2+Math.sin(a)*R1}px,${innerHeight*.47-Math.cos(a)*R1}px) translate(-50%,-50%) rotate(${a}rad)`}}
  P.ui=(P.ui||0)-dt;if(P.ui<=0){P.ui=.1;rhud()}}

/* ========== 23. 화면: 체력, 스킬 버튼, 가방, 상점 ========== */
const pct=(e,v)=>{$(e).style.transform=`scaleX(${cl(v)})`};
function rhud(){if(!rpgOn)return;pct('hpB',P.hp/ST.hp);pct('mpB',P.mp/ST.mp);pct('exB',S.ex/need(S.lv));$('hpT').textContent=`${Math.ceil(P.hp)} / ${ST.hp}`;$('lvT').textContent=S.lv;$('gT').textContent=S.g;$('potN').textContent=S.pot;$('pot').classList.toggle('low',S.pot>0&&!P.dead&&P.hp<ST.hp*.35&&run.phase==='fight');{const b=$('ult'),f=S.ul>=100;b.style.setProperty('--u',(S.ul/100).toFixed(3));b.classList.toggle('full',f);$('ultL').textContent=f?'필살기':Math.floor(S.ul)+'%';const q=ultNext();if(b.dataset.q!=q){b.dataset.q=q;const c=b.querySelector('.ic').style,i=ULTS[q].ic;c.setProperty('--x',i%6);c.setProperty('--y',Math.floor(i/6))}}$('wv').textContent=run.phase==='clear'?'클리어':`${Math.max(1,run.wave)} / ${run.waves}`;
  $('combo').hidden=P.chain<3;$('combo').textContent=`${P.chain} 콤보`;{const t=cbT();if($('combo').dataset.t!=t){const up=t>+($('combo').dataset.t||0);$('combo').dataset.t=t;if(up){toast(`${[0,20,50,100][t]}콤보! 공격력 +${t*5}%`,'#ffcf4a');palSay('bat','신난다!');sfx('rare')}}}if(run.boss&&!$('boss').hidden)pct('bossB',Math.max(0,run.boss.hp)/run.boss.mh);
  S.sl.forEach((i,n)=>{const s=SK[i],b=$('sk'+n),c=P.cds[i],m=s.cd*ST.cd;b.style.setProperty('--c',c>0?(c/m*100)+'%':'0%');b.querySelector('i').textContent=c>0?Math.ceil(c):'';b.classList.toggle('no',!S.sk[i]||P.mp<s.mp)});$('bagB').classList.toggle('sp',S.sp>0)}
function skillUI(){$('sks').innerHTML=S.sl.map((i,n)=>`<button class="sk s${n}" id="sk${n}" data-k="${n}" aria-label="${SK[i].n}">${icS(i)}<i></i>${S.sk[i]?'':`<em>${SK[i].un}레벨</em>`}<small>${SK[i].n.split(' ').pop()}</small></button>`).join('');$('rpg').classList.toggle('nb',S.top<5)}
const ICO={w:'<path d="M18 3 9 12M18 3l3 .500-.500 3L12 15M7 11l6 6M9.500 14.500 4 20" fill="none"/>',c:'<path d="M8 4 3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3c-1 2-7 2-8 0z"/>',h:'<path d="M5 17C6 9 9 5 12 5s6 4 7 12zM3 17h18" />',n:'<path d="M5 4c0 9 3 12 7 12s7-3 7-12" fill="none"/><circle cx="12" cy="18" r="2.800"/>'};
const GI={};{let n=0;for(const k of['w','c','h','n'])for(const q of KIND[k])GI[k+q[1]]=n++}
const ico=(s,r,m,up)=>{const n=GI[s+m];return n==null?'':`<span class="gi${up&&s==='w'?up>9?' ug rb':' ug':''}" style="--x:${n%7};--y:${Math.floor(n/7)};--r:${RAR[r][1]}${up?`;--u:${UPC[up]}`:''}"></span>`};
const WIM={};let wiT=null;function wpImg(i){const k=i.m+'|'+(i.up||0)+'|'+(i.el||'');if(WIM[k])return WIM[k];try{const z=168,s=new THREE.Scene(),p=new THREE.Group(),q=wGeo(i.m),up=i.up||0,e=i.el,o=new THREE.Group(),m=new THREE.Mesh(q.g,gMat({up,el:e==='fire'?'#ff4a10':e==='ice'?'#2a9cff':e==='bolt'?'#ffc21a':''}));o.add(m);if(up)upGlow(q.g,up,o);if(q.o.str)for(const a of q.o.str){const A_=V(...a),B_=V(0,q.o.ny||0,q.o.z0),k=new THREE.Mesh(strG,new THREE.MeshStandardMaterial({color:q.o.c,emissive:q.o.c,emissiveIntensity:.25})),d=B_.clone().sub(A_),h=d.length();k.position.copy(A_);k.scale.set(q.o.sr*1.3,h,q.o.sr*1.3);k.quaternion.setFromUnitVectors(UPY,d.normalize());o.add(k)}p.add(o);p.rotation.set(.1,.5,-.72);s.add(p);s.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(m),c=b.getCenter(V(0,0,0)),d=b.getSize(V(0,0,0)),h=Math.max(d.x,d.y)*.58,a=new THREE.OrthographicCamera(-h,h,h,-h,.1,40);a.position.set(c.x,c.y+2,c.z+10);a.lookAt(c);s.add(new THREE.HemisphereLight('#ffffff','#b8a088',1.7));const l=new THREE.DirectionalLight('#fff2dc',2.8);l.position.set(-4,7,8);s.add(l);
  wiT=wiT||new THREE.WebGLRenderTarget(z*2,z*2,{samples:4});const r0=R.getRenderTarget(),cc=R.getClearColor(new THREE.Color()).clone(),ca=R.getClearAlpha();R.setRenderTarget(wiT);R.setClearColor(0,0);R.clear();R.render(s,a);const n=z*2,px=new Uint8Array(n*n*4);R.readRenderTargetPixels(wiT,0,0,n,n,px);R.setRenderTarget(r0);R.setClearColor(cc,ca);const cv=document.createElement('canvas');cv.width=cv.height=n;const x=cv.getContext('2d'),im=x.createImageData(n,n);for(let y=0;y<n;y++)for(let u=0;u<n;u++){const f=((n-1-y)*n+u)*4,t=(y*n+u)*4,A=px[f+3]/255;for(let c=0;c<3;c++){const v=A?Math.min(1,px[f+c]/255/A):0;im.data[t+c]=255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)}im.data[t+3]=px[f+3]}x.putImageData(im,0,0);m.material.dispose();return WIM[k]=cv.toDataURL()}catch(e){return''}}
const STN={at:'공격력',df:'방어력',hp:'체력',mp:'마나'};
const lines=i=>[...Object.keys(STN).filter(k=>i[k]).map(k=>`${STN[k]} +${Math.round(i[k]*upK(i))}`),...(i.el?[`${EL[i.el][0]} 속성`]:[]),...Object.keys(i.o).map(k=>`${OPT[k][0]} +${i.o[k]}${OPT[k][1]}`)].join(', ');
const spUsed=()=>S.ak+S.sk.reduce((a,v)=>a+Math.max(0,v-1),0),rsC=()=>S.lv<6?0:S.lv*15;let skQ_=false;const mvC=(c,o)=>{let g=0;for(let k=c.up||0;k<o.up-1;k++)g+=upCost({...c,up:k});return Math.round(g*.3)};let junkQ='',sellQ='';let bagTab='eq',sel=null,skSel=null;
function openBag(t){if(ULT.on)return;junkQ='';skQ_=false;bagTab=t||'eq';sel=null;P.hold=false;if(rpgOn){paused=true}$('bagB').classList.remove('new');show('bagP',true);drawBag()}
function closeBag(){show('bagP',false);if(rpgOn&&$('menu').hidden)paused=false;save();rhud();if(rpgOn&&!$('res').hidden)result(run.phase==='clear')}
function drawBag(){
  document.querySelectorAll('[data-t]').forEach(b=>{b.setAttribute('aria-selected',b.dataset.t===(bagTab==='look'?'eq':bagTab));b.classList.toggle('dot',b.dataset.t==='sk'?S.sp>0:b.dataset.t==='eq'?S.bag.some(btr):b.dataset.t==='fr'&&!!run.nf)});let h='';
  const top=`<p class="gold">골드 ${S.g}, 물약 ${S.pot}개</p>`;
  if(bagTab==='eq'){
    h=`<p class="gold">골드 ${S.g}</p><div class="slots">${Object.keys(SLOT).map(k=>{const i=S.eq[k];return`<button data-e="${k}" style="--r:${i?RAR[i.r][1]:'#cfc3b0'}">${i?ico(k,i.r,i.m,i.up):`<span>${SLOT[k]}</span>`}${i&&i.u?'<b class="us">★</b>':''}<small>${i?nm(i):'비어 있음'}</small></button>`}).join('')}</div><p class="st">공격력 ${Math.round(ST.at)}, 방어력 ${Math.round(ST.df)}, 체력 ${ST.hp}, 마나 ${ST.mp}, 치명타 ${ST.cr}%</p>`;
    const cur=sel&&(S.bag.find(i=>i.id===sel)||Object.values(S.eq).find(i=>i&&i.id===sel));
    let dt_='';const mvCost=(c,o)=>mvC(c,o);
    if(cur){const on=S.eq[cur.s]&&S.eq[cur.s].id===cur.id,o=S.eq[cur.s],df=Math.round(worth(cur)-worth(o));dt_=`<div class="det stk" style="--r:${RAR[cur.r][1]}">${cur.s==='w'?`<span class="wv" style="background-image:url(${wpImg(cur)})"></span>`:ico(cur.s,cur.r,cur.m)}<b>${nm(cur)}</b><p>${RAR[cur.r][0]} ${SLOT[cur.s]}, ${cur.lv}레벨. ${lines(cur)}</p>${cur.s==='w'?`<p class="wtr">${KW[cur.m][4].d}</p>`:''}${cur.s==='w'&&on&&(cur.up||0)<10?`<p class="uc"><i style="--u:${UPC[(cur.up||0)+1]}"${(cur.up||0)===9?' class="rb"':''}></i>다음 강화는 ${UPN[(cur.up||0)+1]}</p>`:''}${cur.u?`<p class="tr">★ ${TRT[cur.u].n}<br>${TRT[cur.u].d}</p>`:''}${!on&&o&&o.u&&o.u!==cur.u?`<p class="dn">갈아입으면 지금 재주(${TRT[o.u].n})는 쉬어요</p>`:''}${on?'':`<p>전투력 ${df>=0?`<u class="up">+${df} 올라요</u>`:`<u class="dn">-${-df} 내려가요</u>`}</p>`}<div class="row">${on?`${(cur.up||0)<10?`<button class="go" data-x="up" ${S.g>=upCost(cur)?'':'disabled'}>강화 ${upCost(cur)}골드</button>`:'<span>강화 끝</span>'}${cur.s==='w'?'':`<button data-x="off">벗기</button>`}`:`<button class="go" data-x="on">입기</button>${o&&o.up>(cur.up||0)+1?`<button data-x="mv" ${S.g>=mvCost(cur,o)?'':'disabled'}>강화 옮겨 +${o.up-1}로 입기 ${mvCost(cur,o)}골드</button>`:''}<button data-x="sell" class="${sellQ===cur.id?'warn':''}">${sellQ===cur.id?'정말 팔기':'팔기'} ${price(cur)}골드</button>`}</div></div>`}
    h+=`<div class="row"><button data-x="best">좋은 장비 입기</button><button data-x="look">옷장</button><button data-x="junk" class="${junkQ?'warn':''}">${junkQ||'일반·매직 팔기'}</button><button data-x="as" aria-pressed="${!!S.as}">약한 장비 바로 팔기: ${S.as?'켜짐':'꺼짐'}</button></div><div class="grid">${S.bag.slice().sort((a,b)=>worth(b)-worth(a)).map(i=>`<button data-i="${i.id}" class="${sel===i.id?'on':''}" style="--r:${RAR[i.r][1]}" aria-label="${i.n}">${ico(i.s,i.r,i.m,i.up)}${i.up?`<s>+${i.up}</s>`:''}${i.u?'<b class="us">★</b>':''}${btr(i)?'<u class="up">↑</u>':''}</button>`).join('')||'<p>몬스터를 잡으면 장비가 나와요</p>'}</div>`+dt_;
  }else if(bagTab==='fr')h=frTab();else if(bagTab==='look')h=lookTab();else if(bagTab==='sk'){const q=skSel,l=q==null?0:S.sk[q],eq=S.sl.includes(q),put=q!=null&&l&&!eq,s=SK[q];
    h=jobCard()+`<p class="gold rw">남은 스킬 점수 ${S.sp}점${spUsed()?`<button data-u="r">${skQ_?`${rsC()}골드로 정말 되돌리기`:'점수 되돌리기'}</button>`:''}</p><div class="skr">${icn(S.job?JOBS[S.job].at:12)}<div><b>평타 ${atkT()}단계</b><p>${atkD(atkT())}${S.ak?`, 피해 +${S.ak*6}%`:''}${atkT()<5?`<br>다음: ${atkD(atkT()+1)}`:''}</p></div><button data-u="a" ${akOk()&&S.sp?'':'disabled'}>${S.ak>=4?'최고':akOk()?'올리기':AKL[S.ak]+'레벨'}</button></div>
    ${ultTab()}<p class="sh">${put?'넣을 자리를 눌러요':'지금 쓰는 스킬'}</p><div class="sls${put?' put':''}">${S.sl.map((i,n)=>`<button data-l="${n}" class="${i===q?'on':''}" aria-label="${n+1}번 자리, ${SK[i].n}">${icS(i)}<small>${SK[i].n}</small></button>`).join('')}</div>
    ${q==null?'':`<div class="det skd stk" style="--r:var(--tan)">${icS(q)}<div><b>${s.n}${l?` ${l}단계`:''}</b><p>${s.d(l||1)}</p>${[...TR].filter(k=>TRT[k].s===q).map(k=>`<p class="tr">★ ${TRT[k].d}</p>`).join('')}<p class="mu">마나 ${s.mp}, ${s.cd}초마다${l?'':`, ${s.un}레벨에 배워요`}</p></div>${l?`<button class="go" data-u="${q}" ${l<10&&S.sp?'':'disabled'}>${l>=10?'최고 단계':S.sp?'1점으로 올리기':'점수가 없어요'}</button>`:''}</div>`}
    <p class="sh">모든 스킬</p><div class="skg">${SK.map((s,i)=>s.job&&s.job!==S.job?'':`<button data-s="${i}" class="${i===q?'on':''}${S.sk[i]?'':' lk'}${S.sl.includes(i)?' eq':''}" aria-label="${s.n}">${icS(i)}<small>${s.n}</small><u>${S.sk[i]?S.sk[i]:s.un+'레벨'}</u></button>`).join('')}</div>`}
  else h=top+[['pot','물약',14+S.st*4,'체력을 45% 채워요. 9개까지 들 수 있어요'],['box','장비 상자',70+S.st*30,'지금 단계에 맞는 장비가 하나 나와요'],['box2','고급 장비 상자',260+S.st*110,`레어 등급부터 나와요. ${5-(S.bx||0)%5}번 안에 유니크 이상 확정`]].map(([k,n,c,d])=>`<div class="skr"><div><b>${n}</b><p>${d}</p></div><button data-b="${k}" data-c="${c}" ${S.g>=c&&!(k==='pot'&&S.pot>=9)?'':'disabled'}>${c}골드</button></div>`).join('')+(run.bought?`<div class="det" style="--r:${RAR[run.bought.r][1]}"><b>${run.bought.n}</b><p>${lines(run.bought)}</p>${run.bought.u?`<p class="tr">★ ${TRT[run.bought.u].d}</p>`:''}</div>`:'');
  $('bagC').innerHTML=h}
const equip=i=>{regLook(i);const o=S.eq[i.s];S.bag=S.bag.filter(q=>q.id!==i.id);S.eq[i.s]=i;if(o&&S.as&&o.r<3&&!o.up&&worth(o)<=worth(i))S.g+=price(o);else if(o)S.bag.push(o);wear()};
$('bagC').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;audio();if(d.u!=='r')skQ_=false;
  if(d.jb)openJob();else if(frClick(d));else if(d.i)sel=sel===d.i?null:d.i;else if(d.e)sel=S.eq[d.e]?S.eq[d.e].id:null;
  else if(d.x){const c=S.bag.find(i=>i.id===sel)||Object.values(S.eq).find(i=>i&&i.id===sel);
    if(d.x==='on'&&c){equip(c);sfx('equip')}if(d.x==='up'&&c&&(c.up||0)<10&&S.g>=upCost(c)){S.g-=upCost(c);c.up=(c.up||0)+1;wear();sfx('rare');toast(c.s==='w'?`강화 +${c.up}! ${josa(UPN[c.up],'으로','로')} 빛나요`:`${nm(c)} 강화 성공!`,c.s==='w'?UPC[c.up]:RAR[c.r][1])}if(d.x==='off'&&S.bag.length>=30)toast('가방이 가득 찼어요');else if(d.x==='off'&&c){S.eq[c.s]=null;S.bag.push(c);wear()}if(d.x!=='sell')sellQ='';if(d.x==='sell'&&c&&c.r>1&&sellQ!==c.id)sellQ=c.id;else if(d.x==='sell'&&c){sellQ='';S.g+=price(c);S.bag=S.bag.filter(i=>i.id!==c.id);sel=null;sfx('coin')}
    if(d.x==='best'){let n=0;for(const k in SLOT){const i=S.bag.filter(q=>q.s===k).sort((a,b)=>worth(b)-worth(a))[0];if(i&&btr(i)){equip(i);n++}}if(n)sfx('equip');toast(n?`${n}개 갈아입었어요`:'지금 장비가 제일 좋아요')}
    if(d.x==='mv'&&c){const o=S.eq[c.s],g=o?mvC(c,o):0;if(o&&o.up>(c.up||0)+1&&S.g>=g){S.g-=g;c.up=o.up-1;o.up=0;equip(c);sfx('rare');toast(`강화 +${c.up} 옮기고 입었어요`,RAR[c.r][1])}}
    if(d.x==='look'){bagTab='look';lkImg()}if(d.x==='as'){S.as=S.as?0:1;toast(S.as?'입은 것보다 약한 장비는 줍자마자 팔아요. 유니크와 전설은 남겨요':'이제 모두 가방에 담아요')}if(d.x!=='junk')junkQ='';if(d.x==='junk'&&!junkQ){const j=S.bag.filter(i=>i.r<2&&worth(i)<=worth(S.eq[i.s]));if(!j.length)toast('팔 장비가 없어요');else junkQ=`${j.length}개를 ${j.reduce((a,i)=>a+price(i),0)}골드에 정말 팔기`}else if(d.x==='junk'){junkQ='';const j=S.bag.filter(i=>i.r<2&&worth(i)<=worth(S.eq[i.s])),g=j.reduce((a,i)=>a+price(i),0);S.bag=S.bag.filter(i=>!j.includes(i));S.g+=g;if(j.length)sfx('coin');sel=null;toast(j.length?`${j.length}개 팔아서 +${g}골드`:'팔 장비가 없어요')}}
  else if(d.u==='r'){if(!skQ_)skQ_=true;else if(S.g<rsC()){skQ_=false;toast('골드가 부족해요')}else{S.g-=rsC();S.sp+=spUsed();S.ak=0;S.sk=S.sk.map(v=>Math.min(1,v));skQ_=false;calc();sfx('rare');toast('스킬 점수를 모두 돌려받았어요','#ffe27a')}}
  else if(d.u==='a'&&S.sp>0&&akOk()){S.ak++;S.sp--;sfx('rare')}else if(d.u&&d.u!=='a'&&S.sp>0&&S.sk[+d.u]&&S.sk[+d.u]<10){S.sk[+d.u]++;S.sp--;sfx('item')}
  else if(d.s){skSel=skSel===+d.s?null:+d.s;}
  else if(d.l){const n=+d.l;if(skSel!=null&&S.sk[skSel]&&!S.sl.includes(skSel)){S.sl[n]=skSel;P.cds[skSel]=Math.max(P.cds[skSel],rpgOn&&run.phase==='fight'?3:0);sfx('equip');toast(`${SK[skSel].n} 장착!`,'#ffe27a');skillUI()}else skSel=S.sl[n]}
  else if(d.b&&S.g>=+d.c){S.g-=+d.c;if(d.b==='pot'){S.pot++;sfx('coin')}else{const bx=(S.bx||0)+1,r=d.b==='box2'?Math.max(bx%5===0?3:2,rollR(1)):rollR(0),i=makeItem(pick(['w','c','h','n']),Math.max(1,S.st),r);if(S.bag.length>=30){toast('가방이 가득 찼어요');S.g+=+d.c}else{if(d.b==='box2')S.bx=bx;regLook(i);S.bag.push(i);run.bought=i;sfx(r>2?'rare':'item')}}}
  save();drawBag();rhud();if(d.s&&skSel!=null){const q=document.querySelector('#bagC .skd');q&&q.scrollIntoView({block:'nearest'})}};
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{bagTab=b.dataset.t;sel=null;if(bagTab==='fr')run.nf=0;drawBag()});$('bagX').onclick=()=>closeBag();$('bagB').onclick=()=>openBag(S.sp>0&&!$('bagB').classList.contains('new')?'sk':'eq');
$('nsk').onclick=()=>{const u=+$('nsk').dataset.u;$('nsk').hidden=true;if(ULT.on||P.dead)return;openBag('sk');skSel=u;drawBag()};$('resG').onclick=e=>{const f=e.target.closest('[data-f]');if(f){palSet(f.dataset.f);f.querySelector('em').remove();f.disabled=true;toast(`${josa(MON[f.dataset.f].n,'과','와')} 같이 가요`,'#ffd0e4');return}const c=e.target.closest('[data-p]');if(c){takePick(+c.dataset.p);return}const b=e.target.closest('[data-w]');if(!b)return;const i=S.bag.find(q=>q.id===b.dataset.w);if(!i)return;equip(i);save();sfx('equip');toast(`${nm(i)} 입었어요`,RAR[i.r][1]);b.remove()};$('bRpg').onclick=()=>rpgStart();$('resN').onclick=()=>{if(S.pk&&run.phase==='clear'){toast('전설 장비를 하나 골라 주세요','#ffb04a');return}nextStage()};$('resB').onclick=()=>openBag('eq');$('resShop').onclick=()=>openBag('shop');$('resH').onclick=home;$('resP').onclick=()=>rpgStart(run.stage-1);
{const a=$('atk'),on=e=>{e.preventDefault();audio();if(BF&&BF.t>1&&(!BF.first||BF.ph>1))BF.skip=1;P.hold=true;a.setPointerCapture&&e.pointerId!==undefined&&a.setPointerCapture(e.pointerId);attack();a.classList.add('on')},off=()=>{P.hold=false;a.classList.remove('on')};a.addEventListener('pointerdown',on);for(const n of['pointerup','pointercancel','lostpointercapture'])a.addEventListener(n,off);
 const g=$('gd');g.addEventListener('pointerdown',e=>{e.preventDefault();audio();try{g.setPointerCapture(e.pointerId)}catch(_){}guardOn()});for(const n of['pointerup','pointercancel','lostpointercapture'])g.addEventListener(n,guardOff);
 $('sks').addEventListener('pointerdown',e=>{const b=e.target.closest('[data-k]');if(b){e.preventDefault();audio();cast(+b.dataset.k)}});$('pot').addEventListener('pointerdown',e=>{e.preventDefault();audio();potion()});$('rj').addEventListener('pointerdown',e=>{e.preventDefault();audio();rjump()})}
const rjump=()=>{D.standT=0;if(D.act&&D.act.k[0]!=='a')return;endAct();if(jump())P.inv=Math.max(P.inv,.25)};
function rpgKey(k,e){if(k==='Space'){e.preventDefault();rjump()}else if(k==='KeyJ'||k==='Enter')attack();else if(k==='KeyK'||k==='Digit1')cast(0);else if(k==='KeyL'||k==='Digit2')cast(1);else if(k==='KeyU'||k==='Digit3')cast(2);else if(k==='KeyI'||k==='Digit4')cast(3);else if(k==='KeyH'||k==='Digit5')potion();else if(k==='KeyO'){guardOn();P.gHold=false}else if(k==='KeyR')ult();else if(k==='KeyB')openBag('eq')}
/* 효과음과 배경 음악 */
Object.assign(SFX,{
  tick2(){const t=AC.currentTime;tone(t,'triangle',330+Math.random()*80,.10,.002,.06)},swing(n){hiss(AC.currentTime,'bandpass',n===3?420:800,1.3,.20,.02,n===3?.20:.12,n===3?1800:2600)},hit(){const t=AC.currentTime;hiss(t,'lowpass',1400,.8,.32,.002,.07,300);tone(t,'triangle',210,.22,.002,.09,80)},crit(){const t=AC.currentTime;hiss(t,'lowpass',2600,.8,.42,.002,.11,300);tone(t,'square',320,.14,.002,.12,70);tone(t,'triangle',1250,.12,.002,.10,600)},
  splat(){const t=AC.currentTime;hiss(t,'lowpass',900,.9,.42,.004,.16,200);tone(t,'sine',240,.22,.004,.14,60);for(let i=0;i<4;i++)tone(t+.06+i*.045,'sine',300+Math.random()*300,.06,.004,.05,700)},fire(){hiss(AC.currentTime,'bandpass',700,.9,.22,.02,.28,300)},
  slam(){const t=AC.currentTime;tone(t,'sine',150,.42,.003,.20,42);hiss(t,'lowpass',500,.7,.35,.003,.14)},boom(){const t=AC.currentTime;tone(t,'sine',120,.55,.005,.55,30);hiss(t,'lowpass',800,.7,.5,.005,.5,120)},pop(){const t=AC.currentTime;tone(t,'triangle',520,.20,.003,.13,180);tone(t+.05,'triangle',880,.12,.003,.10,1300)},hurt(){tone(AC.currentTime,'sawtooth',420,.13,.005,.16,170)},
  parry(){const t=AC.currentTime;tone(t,'square',1900,.16,.001,.10,2600);tone(t,'triangle',2850,.24,.001,.55,2700);tone(t+.015,'triangle',3790,.14,.001,.42);hiss(t,'highpass',4200,.8,.30,.001,.10)},block(){const t=AC.currentTime;tone(t,'triangle',620,.26,.001,.10,300);hiss(t,'bandpass',1900,1.2,.26,.001,.07,900)},cue(){tone(AC.currentTime,'sine',2350,.10,.002,.09)},crack(){const t=AC.currentTime;hiss(t,'lowpass',2400,.8,.4,.002,.25,250);tone(t,'sawtooth',300,.16,.002,.22,70)},
  coin(){const t=AC.currentTime;tone(t,'square',1180,.06,.003,.06);tone(t+.055,'square',1580,.06,.003,.10)},item(){const t=AC.currentTime;[660,880,1100].forEach((f,i)=>tone(t+i*.05,'triangle',f,.18,.004,.14))},rare(){const t=AC.currentTime;[523,784,1047,1319,1568].forEach((f,i)=>tone(t+i*.075,'triangle',f,.22,.005,.35))},equip(){const t=AC.currentTime;hiss(t,'bandpass',2600,2,.16,.004,.08);tone(t+.04,'triangle',700,.14,.004,.12)},
  level(){const t=AC.currentTime;[523,659,784,1047,1319].forEach((f,i)=>{tone(t+i*.085,'triangle',f,.24,.006,.40);tone(t+i*.085,'square',f/2,.05,.006,.25)})},drink(){const t=AC.currentTime;for(let i=0;i<3;i++)tone(t+i*.09,'sine',300+i*70,.18,.01,.07,480+i*80)},whirl(){hiss(AC.currentTime,'bandpass',500,1.2,.22,.1,.85,1600)},dash(){hiss(AC.currentTime,'bandpass',400,1.1,.30,.02,.32,3000)},howl(){SFX.bark(0);const t=AC.currentTime;tone(t,'sawtooth',260,.12,.05,.55,170);hiss(t,'lowpass',900,.8,.22,.03,.5,200)},rain(){const t=AC.currentTime;tone(t,'sine',1800,.10,.05,.8,400);SFX.bark(1)},lose(){const t=AC.currentTime;[392,349,311,262].forEach((f,i)=>tone(t+i*.17,'triangle',f,.20,.01,.30))}});
let musT=null,musN=0,musAt=0;const SONG=[[57,60,64,69],[53,57,60,65],[55,59,62,67],[52,56,59,64]],mf=n=>440*2**((n-69)/12);
function rpgInit(){const h=$('nums');for(let i=0;i<44;i++){const e=document.createElement('b');e.hidden=true;h.appendChild(e);NUM.push({e,t:9,l:1})}(document.fonts&&document.fonts.load?document.fonts.load('40px '+getComputedStyle(document.body).fontFamily,'0123456789!').catch(()=>0):Promise.resolve()).then(dmgAtlas);ultInit();jobFix();calc();skillUI();dress();advText()}
const advText=()=>{$('bRpgS').textContent=S.lv>1||S.st>1?`${S.lv}레벨${S.job?' '+jName():''}, ${S.st}단계부터`:'몬스터를 물리치고 장비를 모아요'};
// 몬스터·전리품 재질을 미리 만들어 두고 계속 들고 있기(등장할 때 끊기지 않게)
let KEEP=null;function keepWarm(){if(KEEP)return;KEEP=new THREE.Group();{const f=G3();for(const k in MK)f.add(new THREE.Mesh(dropG,mMat(k)),new THREE.Mesh(dropG,mMat(k,{side:THREE.DoubleSide})));KEEP.add(f,MON.slime.mk('#5c6',0).g,MON.ghost.mk('#fff',0).g,MON.bee.mk(MON.bee.c[0]).g,eyes('kp',[[.1,0,0,0]],'#fff','#fff'),new THREE.Mesh(gooG,gooM('#fff')))}for(const a of[['gold',1],['pot',1],...['w','c','h','n'].map(s=>['item',{s,r:2}])]){drop(a[0],0,0,a[1]);const l=LOOT.pop();SC.remove(l.g);KEEP.add(l.g)}
  KEEP.add(new THREE.Sprite(barM('#fff')),new THREE.Sprite(new THREE.SpriteMaterial({map:FLAME[0].material.map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})),new THREE.Mesh(boneG,BONE[0].m.material));KEEP.traverse(o=>{if(o.isMesh)o.castShadow=true});try{R.compile(KEEP,CAM,SC)}catch(e){}}
/* ========== 23-2. 필살기: 왕발바닥 도장 ========== */
const ULT={on:false,a:null,g:null,base:null,mini:[],cut:0},UT={leap:1.10,fall:1.78,hit:2.52,rain:3.02,pose:3.92,end:4.45};
const ultCol=()=>{const e=S.eq.w&&S.eq.w.el;return e?EL[e][1]:'#ffd34d'},ultName=u=>u?({fire:'불꽃 ',ice:'눈꽃 ',bolt:'번개 '}[S.eq.w&&S.eq.w.el]||'')+ULTS[u].n:({fire:'불꽃 발바닥 도장',ice:'눈꽃 발바닥 도장',bolt:'번개 발바닥 도장'}[S.eq.w&&S.eq.w.el]||'왕발바닥 도장');
const ulGain=n=>{if(ULT.on||P.dead||run.phase!=='fight')return;const a=S.ul;S.ul=Math.min(100,S.ul+n*(palOn('imp')?1.1:1));if(a<100&&S.ul>=100){sfx('rare');toast('필살기 준비 완료!','#ffe27a');palSay('imp','다 찼다!')}};
/* ---------- 그림: 발바닥 무늬, 마법진 ---------- */
const pawPath=(x,cx,cy,s)=>{x.beginPath();x.moveTo(cx,cy-.02*s);x.bezierCurveTo(cx+.20*s,cy-.04*s,cx+.34*s,cy+.20*s,cx+.27*s,cy+.34*s);x.bezierCurveTo(cx+.20*s,cy+.46*s,cx+.08*s,cy+.36*s,cx,cy+.37*s);x.bezierCurveTo(cx-.08*s,cy+.36*s,cx-.20*s,cy+.46*s,cx-.27*s,cy+.34*s);x.bezierCurveTo(cx-.34*s,cy+.20*s,cx-.20*s,cy-.04*s,cx,cy-.02*s);x.fill();for(const[a,b,r]of[[-.37,-.03,-.35],[-.14,-.25,-.10],[.14,-.25,.10],[.37,-.03,.35]]){x.beginPath();x.ellipse(cx+a*s,cy+b*s,.105*s,.15*s,r,0,7);x.fill()}};
const printT=canvasTex(512,512,x=>{x.shadowColor='#fff';x.shadowBlur=34;x.fillStyle='rgba(255,255,255,.85)';pawPath(x,256,236,430);x.shadowBlur=10;x.fillStyle='#fff';pawPath(x,256,236,400)});
const circT=canvasTex(1024,1024,x=>{x.translate(512,512);x.strokeStyle='#fff';x.fillStyle='#fff';x.shadowColor='#fff';x.shadowBlur=16;const C=(r,w)=>{x.lineWidth=w;x.beginPath();x.arc(0,0,r,0,7);x.stroke()};C(488,9);C(462,3);C(360,5);C(345,2);
  for(let i=0;i<48;i++){const a=i*Math.PI/24;x.lineWidth=i%4?3:8;x.beginPath();x.moveTo(Math.cos(a)*(i%4?440:424),Math.sin(a)*(i%4?440:424));x.lineTo(Math.cos(a)*458,Math.sin(a)*458);x.stroke()}
  x.lineWidth=5;for(const o of[0,Math.PI/3]){x.beginPath();for(let i=0;i<4;i++){const a=o+i*2.0944-1.5708;x[i?'lineTo':'moveTo'](Math.cos(a)*345,Math.sin(a)*345)}x.stroke()}
  for(let i=0;i<6;i++){x.save();x.rotate(i*1.0472);x.translate(0,-402);pawPath(x,0,-4,56);x.restore()}pawPath(x,0,-22,250)});
const ultMat=(map,o={})=>new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,...o});
/* ---------- 거대한 발 (복슬복슬 털과 분홍 젤리) ---------- */
function ultMesh(){
  if(ULT.g)return;const w='#e6d9c8',dk='#a08872',pk='#f58fa3',T=[[-.50,.25,.30],[-.185,.27,.60],[.185,.27,.60],[.50,.25,.30]];
  const fur=fuzz('ultp',()=>[pe(w,[0,.42,-.08],[.60,.36,.50]),...T.map(t=>pe(w,t,[.185,.215,.27])),pc(w,[0,.62,-.16],[0,.86,-.22],.40,.34)],{h:.046,k:.022,paint:(p,n)=>{let a=9,b=9;for(const t of T){const d=Math.hypot(p[0]-t[0],(p[2]-t[2])*.8);if(d<a){b=a;a=d}else if(d<b)b=d}const s=ss(.10,.015,b-a)*ss(.02,.22,p[2])*ss(.75,.35,p[1]);return s>0?mix(rgb(w),rgb(dk),s*.9):null}},.060,7);
  const pad=PM('ultq','skin',()=>[pe(pk,[0,.085,.02],[.27,.10,.17]),pe(pk,[-.16,.09,-.13],[.15,.095,.14]),pe(pk,[.16,.09,-.13],[.15,.095,.14]),...T.map(([x,y,z])=>pe(pk,[x*1.01,.072,z+.03],[.125,.098,.155]))],{h:.03,k:.05},{roughness:.35});
  const claw=new THREE.Mesh(merge(T.map(([x,y,z])=>{const c=new THREE.ConeGeometry(.045,.17,10);c.rotateX(1.95);c.translate(x*1.03,y-.02,z+.30);return[c,'#4a3a34']})),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35})),cl_=new THREE.Mesh(merge(Array.from({length:15},(_,i)=>{const a=i*.84,q=i<9?.50:.24,c=new THREE.SphereGeometry(.17+.07*((i*7)%4)/3,14,10);c.translate(Math.cos(a)*q,1.06+.05*(i%3)+(i<9?0:.10),-.22+Math.sin(a)*q*.9);return[c,'#ffffff']})),new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,emissive:'#fff6e6',emissiveIntensity:.9,transparent:true,opacity:.97}));
  fur.material.emissive.set('#fff4dc');fur.material.emissiveIntensity=.03;pad.material.emissive.set(pk);pad.material.emissiveIntensity=.55;
  const g=G3(),paw=G3();paw.add(fur,pad,claw,cl_);paw.scale.setScalar(6.2);
  const bg=new THREE.CylinderGeometry(2.9,3.0,30,28,1,true);bg.translate(0,25,-1.2);const bmT=canvasTex(8,128,x=>{const q=x.createLinearGradient(0,0,0,128);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.75,'rgba(255,255,255,.55)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,8,128)}),beam=new THREE.Mesh(bg,ultMat(bmT,{side:THREE.DoubleSide}));
  const pl=new THREE.PlaneGeometry(1,1);pl.rotateX(-Math.PI/2);const cir=new THREE.Mesh(pl,ultMat(circT)),prt=new THREE.Mesh(pl,ultMat(printT));prt.rotation.y=Math.PI;
  const shT=canvasTex(128,128,x=>{const q=x.createRadialGradient(64,64,8,64,64,62);q.addColorStop(0,'rgba(0,0,10,.75)');q.addColorStop(.6,'rgba(0,0,10,.5)');q.addColorStop(1,'rgba(0,0,10,0)');x.fillStyle=q;x.fillRect(0,0,128,128)}),shd=new THREE.Mesh(pl,new THREE.MeshBasicMaterial({map:shT,transparent:true,depthWrite:false,fog:false}));
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(128,128,x=>{const q=x.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(255,255,255,.9)');q.addColorStop(.3,'rgba(255,255,255,.35)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,128,128)}),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  const dome=new THREE.Mesh(new THREE.SphereGeometry(1,40,16,0,6.2832,0,1.5708),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{c:{value:new THREE.Color()},o:{value:1}},vertexShader:'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 c;uniform float o;varying vec3 n,v;void main(){float f=pow(1.-abs(dot(n,v)),2.2);gl_FragColor=vec4(c*f*1.6,f*o);}'}));
  const rk=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#8a7a66',roughness:.95,flatShading:true}),34);rk.frustumCulled=false;rk.castShadow=true;
  const aura=new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.7,9,28,1,true),ultMat(canvasTex(256,256,x=>{for(let i=0;i<46;i++){const X=Math.random()*256,W=2+Math.random()*9,h=70+Math.random()*180,q=x.createLinearGradient(0,256-h,0,256);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(1,`rgba(255,255,255,${.25+Math.random()*.5})`);x.fillStyle=q;x.fillRect(X,256-h,W,h)}}),{side:THREE.BackSide}));aura.geometry.translate(0,4.5,0);
  // 작은 빛 발바닥: 털 없이 젤리 모양만
  const mg=merge([[0,.16,-.06,.34,.16,.27],[-.36,.14,.22,.13,.12,.17],[-.13,.14,.40,.13,.12,.18],[.13,.14,.40,.13,.12,.18],[.36,.14,.22,.13,.12,.17]].map(([x,y,z,a,b,c])=>{const s=new THREE.SphereGeometry(1,14,10);s.scale(a,b,c);s.translate(x,y,z);return[s,'#ffffff']}));
  for(let i=0;i<8;i++){const m=new THREE.Mesh(mg,new THREE.MeshBasicMaterial({transparent:true,opacity:.95,fog:false})),p=new THREE.Mesh(pl,ultMat(printT));p.rotation.y=Math.PI;m.scale.setScalar(2.1);m.visible=p.visible=false;g.add(m,p);ULT.mini.push({m,p,t:9})}
  for(const o of[cir,prt,shd,beam,halo,dome])o.renderOrder=2;g.add(paw,beam,cir,prt,shd,halo,dome,rk,aura);ultMesh2(g);Object.assign(ULT,{g,paw,beam,cir,prt,shd,halo,dome,rk,aura,fur,rocks:[]});try{R.compile(g,CAM,SC)}catch(e){}g.visible=false;SC.add(g)}
/* ---------- 세상을 어둡게: 바오만 밝게 남김 ---------- */
const NIGHT=new THREE.Color('#0b0d2a');
function ultDim(k){const b=ULT.base;if(!b)return;TH.uTint.value.copy(b.tint).multiplyScalar(1-.74*k);TH.uTint.value.b+=.10*k;SKY.material.color.copy(b.sky).lerp(NIGHT,k*.94);SC.fog.color.copy(b.fog).lerp(NIGHT,k*.94);GR.uFogC.value.copy(SC.fog.color);DL.intensity=b.dl*(1-.72*k);HEMI.intensity=b.hemi*(1-.66*k);HILLM[0].color.copy(b.hill).lerp(NIGHT,k*.9)}
function ultStop(){if(!ULT.on)return;ultDim(0);ULT.on=false;ULT.a=ULT.base=null;ULT.g.visible=false;DUN.pil.visible=true;for(const f of FLAME)f.visible=true;for(const m of RPG.M)m.g.visible=true;D.fly=null;for(const q of ULT.mini)q.m.visible=q.p.visible=false;$('ultO').className='';document.body.classList.remove('ult','big','aim');$('ultH').hidden=true;D.big=1;D.thrust=0;WPN.visible=D.armed;D.moveK=ST.mv||1;if(D.air){D.air=true;D.vy=0}else D.y=0}
function ult(){
  if(!rpgOn||P.dead||paused||ULT.on)return;if(S.ul<100){toast(`필살기 게이지 ${Math.floor(S.ul)}%`,'#ffe9c4');return}
  if(D.air||D.crouch>0||(D.act&&D.act.k[0]!=='a'))return;if(palOn('dragon'))later(4.6,()=>palSay('dragon','크앙!'));const L=RPG.M.filter(m=>m.st!=='die');if(run.phase!=='fight'||!L.length){toast('몬스터가 있을 때 쓸 수 있어요');return}
  ultMesh();const U=ultNext();S.ul=0;S.un=ultAfter(U);endAct();for(const e of SKE.slice())e.burst&&e.burst();skClear();guardOff();P.guard=false;P.hold=false;P.ctr=0;P.cm=null;P.combo=P.comboT=P.queue=0;
  // 발바닥이 떨어질 자리: 보스가 있으면 보스, 없으면 가운데
  let x=0,z=0,w=0;for(const m of L){const q=m.boss?9:1;x+=m.x*q;z+=m.z*q;w+=q}x/=w;z/=w;const R_=(D.arena||20)-8.5,r=Math.hypot(x,z);if(r>R_){x*=R_/r;z*=R_/r}if(!PARK.visible)z=Math.max(z,-2.5);
  D.act={k:'ult',u:U,tp:0,t:0,d:ULTS[U].end,hit:0,done:new Set(),yaw:Math.PI,x,z,x0:D.x,z0:D.z,c:S.eq.w&&S.eq.w.el?ultCol():ULTS[U].c};Object.assign(ULT,{on:true,a:D.act,cut:0,rocks:[],base:{tint:TH.uTint.value.clone(),sky:SKY.material.color.clone(),fog:SC.fog.color.clone(),dl:DL.intensity,hemi:HEMI.intensity,hill:HILLM[0].color.clone()}});
  for(const s of SHOT){SC.remove(s.s);s.s.material.dispose()}SHOT.length=0;for(const o of FANP)o.q.visible=false;for(const q of RPOOL)q.a.visible=q.b.visible=false;
  for(const m of L){m.st='go';m.wind=m.str=0;m.tr=m.dsh=0;m.fade=1;m.sleep=0;m.g.rotation.z=0;m.cd=Math.max(m.cd,1.2);m.g.scale.setScalar(m.k);m.ux=m.x;m.uz=m.z;m.bar.forEach(b=>b.visible=false)}
  const u=ULT,c=D.act.c;u.g.visible=true;for(const o of u.g.children)o.visible=false;DUN.pil.visible=false;for(const f of FLAME)f.visible=false;u.aura.visible=U===0||U===2;for(const o of[u.cir,u.prt,u.beam,u.halo,u.aura])o.material.color.set(c);u.dome.material.uniforms.c.value.set(c);for(const q of u.mini){q.t=9;q.m.material.color.set(c).lerp(new THREE.Color('#fff'),.12);q.p.material.color.set(c)}
  $('ultN').textContent=ultName(U);$('ultO').style.setProperty('--e',c);$('ultO').className='a';document.body.classList.add('ult');if(U===3)document.body.classList.add('aim');sfx(U?['','u1Up','u2Up','u3Up'][U]:'ultUp');ultHint();rhud();save()}
const ulO=new THREE.Object3D(),eo=x=>1-(1-cl(x))**3,ei=x=>cl(x)**2.4;
const ultAct=dt=>{const A=D.act;return A.u?ULA[A.u](A,dt):ultAct0(dt)};
function ultAct0(dt){                                       // 바오 몸과 효과
  const A=D.act,t=A.t,u=ULT,c=A.c,lx=A.x,lz=A.z-6.6;P.inv=Math.max(P.inv,.5);D.moveK=.01;D.v=0;D.standW=1;let o={hx:0,lg:0};
  if(t>UT.leap&&t<UT.pose)hnt('두드려요!',`작은 발바닥 +${Math.min(13,A.tp)}`,'l');else $('ultH').hidden=true;
  ultDim(t<UT.hit?ss(0,.35,t):1-ss(UT.rain-.1,UT.pose+.2,t));
  // 기 모으기
  if(t<UT.leap){D.wx+=(-.10-D.wx)*damp(9,dt);D.hold=1;D.wa=-.66*ss(0,.15,t)+.04*Math.sin(t*34)*ss(.3,1,t);o.hx=-.16;u.aura.position.set(D.x,0,D.z);u.aura.rotation.y=t*5;const k=ss(.05,.4,t);u.aura.scale.set(1+.06*Math.sin(t*40),k*(1+.1*Math.sin(t*23)),1+.06*Math.sin(t*40));u.aura.material.opacity=.75*k;
    if(Math.random()<dt*70){const a=Math.random()*6.283,r=1.2+Math.random()*2.6;spawn('star',D.x+Math.cos(a)*r,.1+Math.random()*.6,D.z+Math.sin(a)*r,-Math.cos(a)*r*1.3,3.5+Math.random()*3,-Math.sin(a)*r*1.3,.7,.34)}cam.shake=Math.max(cam.shake,.16*t)}
  else if(t<UT.fall){if(A.hit<1){A.hit=1;u.aura.visible=false;D.air=true;sfx('ultGo');ringFx(D.x,D.z,4,c,.4);puff(D.x,D.z,8,1.3);cam.shake=.5;u.cir.visible=true}
    const q=(t-UT.leap)/(UT.fall-UT.leap);D.fly=.01+12*eo(q);D.x=gl(A.x0,lx,q*q*(3-2*q));D.z=gl(A.z0,lz,q*q*(3-2*q));A.yaw=Math.PI;D.yaw=Math.PI+eo(q)*Math.PI*4;D.wx=-.10;D.wa=-.62;D.hold=1;
    for(let i=0;i<2;i++)spawn('star',D.x+rr(.5),D.y+.5+rr(.5),D.z+rr(.5),rr(.5),-1,rr(.5),.6,.4);
    for(const m of RPG.M)if(m.st!=='die'&&m.ux!=null){const dx=m.ux-A.x,dz=m.uz-A.z,r=Math.hypot(dx,dz)||1,k=Math.min(r,m.boss?1.2:1.6+r*.20,4.3)/r,e=ss(0,1,q);m.x=gl(m.ux,A.x+dx*k,e);m.z=gl(m.uz,A.z+dz*k,e);m.vx=m.vz=0;m.g.position.x=m.x;m.g.position.z=m.z;m.g.rotation.y+=dt*9*Math.sin(q*3.14)}}
  else if(t<UT.hit){D.fly=12;D.x=lx;D.z=lz;A.yaw=0;const q=(t-UT.fall)/(UT.hit-UT.fall);if(q>.72){const e=ei((q-.72)/.28);D.fly=12*(1-e);D.wx=-.1+2.1*e;D.wa=-.62*(1-e);D.hold=1-e}else{D.wx=-.10;D.wa=-.62;D.hold=1}
    if(A.hit<2){A.hit=2;u.paw.visible=u.beam.visible=u.shd.visible=u.halo.visible=true;sfx('ultDn')}
    const y=q<.72?23-13.5*ss(0,.72,q):9.5*(1-ei((q-.72)/.28));ULT.y=y;u.paw.position.set(A.x,y,A.z);u.paw.rotation.set(.0,Math.PI,0);u.paw.scale.set(6.2,6.2,6.2);u.beam.position.copy(u.paw.position);u.beam.material.opacity=.8;u.halo.position.set(A.x,y+4,A.z+3);u.halo.scale.setScalar(26);u.halo.material.opacity=.55;const s=9+5*q;u.shd.position.set(A.x,.07,A.z);u.shd.scale.set(s,1,s);u.shd.material.opacity=q}
  else{
    if(A.hit<3){A.hit=3;ultSlam(A)}
    const q=t-UT.hit,sq=Math.max(0,1-q*4.5);D.x=lx;D.z=lz;D.fly=null;if(D.air){D.air=false;D.y=0;D.vy=0;D.land=1;for(const L of LEGS){neutral(L,L.p);L.down=true}}
    if(q<.5){u.paw.scale.set(6.2*(1+.16*sq),6.2*(1-.22*sq),6.2*(1+.16*sq));u.paw.position.y=ss(.22,.5,q)*9;const f=1-ss(.24,.5,q);u.paw.scale.multiplyScalar(.15+.85*f);u.beam.material.opacity=.8*f;u.beam.position.y=u.paw.position.y;u.halo.material.opacity=.7*f;u.halo.position.y=3;u.shd.material.opacity=f;if(q>.24&&Math.random()<dt*200)for(let i=0;i<3;i++)spawn('star',A.x+rr(3),1+Math.random()*9,A.z+rr(3),rr(2),2+Math.random()*3,rr(2),.9,.45)}else u.paw.visible=u.beam.visible=u.halo.visible=u.shd.visible=false;
    u.prt.material.opacity=Math.min(1,q*9)*(1-ss(1.2,1.9,q))*(.85+.15*Math.sin(q*26));const d=Math.min(1,q/.75);u.dome.visible=d<1;const ds=1+11*eo(d);u.dome.scale.set(ds,ds*.62,ds);u.dome.material.uniforms.o.value=(1-d);
    // 뒤에서 작은 발바닥이 다다다다, 바오는 돌아서서 포즈
    if(t>UT.hit+.22)A.yaw=Math.PI;D.spin=t>UT.hit+.2&&t<UT.hit+.5;if(t<UT.hit+.25){D.wx=2.0;D.wa=0;D.hold=0;o.lg=.5}else{D.hold=1;D.wx+=(-.08-D.wx)*damp(10,dt);D.wa+=(-.66-D.wa)*damp(10,dt);o.hx=-.10;o.lg=-.12}
    const N0=11+Math.min(13,A.tp),n=A.hit<3?-1:Math.min(Math.floor((t-UT.rain)/(.825/N0)),A.hit-2);if(n>=0&&n<N0&&A.hit<4+n){A.hit=4+n;const L=RPG.M.filter(m=>m.st!=='die'),m=L.length?L[n%L.length]:null,a=n*2.4,x=m?m.x+rr(.5):A.x+Math.cos(a)*(1+n*.32),z=m?m.z+rr(.5):A.z+Math.sin(a)*(1+n*.32),s=u.mini[n%u.mini.length];Object.assign(s,{t:0,x,z,h:0,a:rr(.7)})}
    if(t>UT.pose){D.happy=Math.max(D.happy,1.5);if(!A.brk){A.brk=1;D.bark=0;D.barks=1;sfx('bark',0)}}}
  if(u.cir.visible){const q=(t-UT.leap)/.5,k=eo(q)*(t<UT.hit?1:1+(t-UT.hit)*.6),s=17*k;u.cir.position.set(A.x,.09,A.z);u.cir.scale.set(s,1,s);u.cir.rotation.y=t*1.1;u.cir.material.opacity=(t<UT.hit?.95:Math.max(0,.95-(t-UT.hit)*1.6));if(u.cir.material.opacity<=0)u.cir.visible=false}
  for(const s of u.mini)if(s.t<1.1){s.t+=dt;const q=s.t/.24;if(q<1){s.m.visible=true;s.p.visible=false;s.m.position.set(s.x,12*(1-q*q),s.z);s.m.rotation.x=1.30*(1-q**5);s.m.material.opacity=.95;s.m.rotation.y=Math.PI+s.a}
    else{if(!s.h){s.h=1;s.m.position.y=0;sfx('ultTap');ringFx(s.x,s.z,2.3,c,.28);cam.shake=Math.max(cam.shake,.30);ultArea(s.x,s.z,1.9,.55,{kb:1.5,stun:.9,big:1,nn:1})}const f=(s.t-.24)/.18;s.m.visible=f<1;s.m.material.opacity=.8*(1-f);if(f<1)s.m.scale.set(2.9*(1+f*.5),2.9*(1-f*.9),2.9*(1+f*.5));s.p.visible=true;s.p.position.set(s.x,.10,s.z);s.p.rotation.y=Math.PI+s.a;s.p.scale.set(4,1,4);s.p.material.opacity=1-ss(.5,1.1,s.t)}if(s.t>=1.1)s.m.visible=s.p.visible=false;if(q<1)s.m.scale.setScalar(2.9)}
  return o}
// 보스는 한 번에 너무 많이 깎이지 않게 위쪽을 막아 둠
function ultArea(x,z,r,mul,o){for(const m of RPG.M.slice())if(m.st!=='die'&&m.st!=='in'&&Math.hypot(m.x-x,m.z-z)<m.r+r)hit(m,m.boss?Math.min(mul,m.mh*(mul>2?.15/1.8:.010)/ST.at):mul,{...o,ul:1})}
function ultSlam(A){
  const u=ULT,c=A.c,x=A.x,z=A.z;u.prt.visible=u.dome.visible=u.rk.visible=true;u.prt.position.set(x,.11,z);u.prt.scale.set(11.5,1,11.5);u.dome.position.set(x,0,z);sfx('ultHit');$('ultO').className='b';cam.shake=1.5;
  ringFx(x,z,13,'#ffffff',.55);ringFx(x,z,9.5,c,.75);ringFx(x,z,6,'#ffffff',.42);for(let i=0;i<26;i++){const a=i/26*6.283,r=4.4+Math.random();spawn('dust',x+Math.cos(a)*r,.3+Math.random()*.5,z+Math.sin(a)*r,Math.cos(a)*(6+Math.random()*4),1+Math.random()*2.4,Math.sin(a)*(6+Math.random()*4),.55,1.1+Math.random()*.6)}
  for(let i=0;i<30;i++){const a=Math.random()*6.283;spawn('star',x+Math.cos(a)*3,.5+Math.random()*2,z+Math.sin(a)*3,Math.cos(a)*9,3+Math.random()*7,Math.sin(a)*9,.9,.55)}
  u.rocks=Array.from({length:34},()=>{const a=-.35+Math.random()*3.84,r=3.6+Math.random()*1.8,v=3+Math.random()*6;return{x:x+Math.cos(a)*r,y:.1,z:z+Math.sin(a)*r,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:5+Math.random()*9,s:.10+Math.random()*.26,a:Math.random()*6,w:rr(14)}});u.rk.material.color.set(TH.uStone.value?'#5d6274':'#8a6f4e');
  for(const m of RPG.M)if(m.st!=='die'){m.flat=1;if(m.st==='in')m.st='go'}ultArea(x,z,99,8,{kb:0,stun:2.4,big:1,cr:1});P.hitS=.09;P.slow=.22;P.slowT=.42}
function ultStep(dt){                                       // 납작해진 몬스터, 돌조각
  for(const m of RPG.M)if(m.flat>0&&m.st!=='die'){m.flat=Math.max(0,m.flat-dt*.95);const q=1-m.flat,f=q<.45?1:Math.max(0,1-(q-.45)/.55)*Math.cos((q-.45)*26);m.g.scale.set(m.k*(1+.55*f),m.k*(1-.80*Math.max(-.3,f)),m.k*(1+.55*f));if(m.flat<=0)m.g.scale.setScalar(m.k)}
  if(ULT.on&&ULT.rk.visible){const M=ULT.rk;ULT.rocks.forEach((r,i)=>{r.vy-=22*dt;r.x+=r.vx*dt;r.y+=r.vy*dt;r.z+=r.vz*dt;if(r.y<r.s*.5){r.y=r.s*.5;r.vy*=-.35;r.vx*=.6;r.vz*=.6;r.w*=.5}r.a+=r.w*dt;ulO.position.set(r.x,r.y,r.z);ulO.rotation.set(r.a,r.a*.7,0);ulO.scale.setScalar(r.s*(ULT.a?1-ss(UT.pose-.2,UT.end,ULT.a.t):0)+1e-4);ulO.updateMatrix();M.setMatrixAt(i,ulO.matrix)});M.instanceMatrix.needsUpdate=true}
  if(ULT.on)for(const m of RPG.M)m.bar[0].visible=m.bar[1].visible=false;
  if(ULT.on&&D.act!==ULT.a)ultStop()}
/* ---------- 카메라 연출 ---------- */
const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches),uc=V(0,0,0),ut=V(0,0,0),un=V(0,0,0),uq=new THREE.Quaternion();
function ultCam(){
  const A=ULT.a;if(!A)return;if(A.u){ultCam2(A);return}const t=A.t,tall=CAM.aspect<.8,w=tall?1:.72,x=A.x,z=A.z;let k=1;un.copy(CAM.position);uq.copy(CAM.quaternion);
  if(t<UT.leap){const q=ss(0,UT.leap,t),a=Math.PI+.62-.34*q,d=gl(8.2,tall?5.0:4.4,eo(q*1.15));B.head.getWorldPosition(va);uc.set(D.x+Math.sin(a)*d,gl(.9,1.5,q),D.z+Math.cos(a)*d);ut.set(D.x,gl(2.1,va.y-.1,q),D.z);k=ss(0,.22,t);
    for(const m of RPG.M){const dx=uc.x-D.x,dz=uc.z-D.z,L=Math.hypot(dx,dz),u=((m.x-D.x)*dx+(m.z-D.z)*dz)/(L*L),h=Math.abs((m.x-D.x)*dz-(m.z-D.z)*dx)/L;m.g.visible=!(u>-.12&&h<m.r+1.3)}}   // 바오를 가리는 몬스터는 잠깐 숨김
  else if(t<UT.fall){for(const m of RPG.M)m.g.visible=true;const q=(t-UT.leap)/(UT.fall-UT.leap);uc.set(gl(A.x0,x,.5)+1.6,.7,Math.min(A.z0,z-6.6)-7.5*w);ut.set(D.x,Math.max(2.2,D.y+1.2),D.z)}
  else if(t<UT.hit-.17){const q=(t-UT.fall)/(UT.hit-UT.fall);uc.set(x+2.3,.7,z-(tall?15:23));ut.set(x,Math.max(4.2,(ULT.y||23)*(tall?.66:.72)),z)}
  else if(t<UT.rain){const q=ss(UT.hit-.17,UT.rain,t),s=tall?1.28:.92;uc.set(x+1.5*q,(13.5+1.5*q)*s,z-(17+2*q)*s);ut.set(x,1.6,z-1)}
  else{const q=ss(UT.rain,UT.pose+.1,t);uc.set(D.x-1.5+.9*q,gl(3.0,2.3,q),D.z-gl(9.6,8.0,q)*(tall?1:.8));ut.set(D.x+(tall?.1:.9),gl(2.9,2.6,q),D.z+1);k=1-ss(UT.pose+.12,UT.end-.02,t)}
  CAM.position.copy(uc);CAM.lookAt(ut);if(k<1){CAM.position.lerpVectors(un,uc,k);CAM.quaternion.slerpQuaternions(uq,CAM.quaternion.clone(),k)}
  if(cam.shake>0&&!calm){const q=Math.min(.5,cam.shake*cam.shake*.34)*k;CAM.position.x+=rr(q);CAM.position.y+=Math.abs(rr(q));CAM.position.z+=rr(q)}
  SKY.position.set(CAM.position.x,0,CAM.position.z)}
Object.assign(SFX,{
  ultUp(){const t=AC.currentTime;tone(t,'sawtooth',90,.16,.5,1.05,420);tone(t,'sine',180,.20,.4,1.05,1400);hiss(t,'bandpass',400,1.4,.24,.6,1.05,4200);[0,.14,.28,.42,.56,.70,.84].forEach((d,i)=>tone(t+d,'triangle',[523,587,659,784,880,1047,1319][i],.13,.005,.28))},
  ultGo(){const t=AC.currentTime;hiss(t,'bandpass',500,1,.42,.01,.55,5000);tone(t,'sine',160,.40,.004,.30,620);SFX.bark(1)},ultDn(){const t=AC.currentTime;tone(t,'sine',1900,.20,.02,.72,160);tone(t,'triangle',950,.12,.02,.72,80);hiss(t,'lowpass',300,.9,.34,.45,.74,2600)},
  ultHit(){const t=AC.currentTime;tone(t,'sine',105,.85,.003,1.25,24);tone(t,'triangle',62,.55,.004,.9,28);hiss(t,'lowpass',3200,.7,.75,.002,.30,200);hiss(t+.05,'lowpass',700,.7,.55,.02,1.2,70);tone(t+.06,'triangle',1568,.16,.004,1.1);tone(t+.06,'triangle',2093,.12,.004,1.1)},ultTap(){const t=AC.currentTime;tone(t,'sine',190,.30,.002,.13,55);hiss(t,'lowpass',1500,.8,.24,.002,.07,300);tone(t,'triangle',900+Math.random()*500,.10,.002,.10)}});
function ultInit(){const b=$('ult');b.addEventListener('pointerdown',e=>{e.preventDefault();audio();ult()})}
/* ========== 24. 새 스킬 8종 ========== */
// 입자 묶음: 한 번에 그리는 그림판(또는 돌멩이) 여러 개
const SKP={},SKE=[],skQ=new THREE.Quaternion(),skE=new THREE.Euler(),skM=new THREE.Matrix4(),skS=new THREE.Vector3(),skV=new THREE.Vector3(),skC=new THREE.Color();
function skPool(k,n,geo,mat,solid){const m=new THREE.InstancedMesh(geo,mat,n);m.count=0;m.frustumCulled=false;m.visible=false;m.setColorAt(0,skC.set('#fff'));m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.renderOrder=solid?0:6;if(solid)m.castShadow=true;SC.add(m);SKP[k]={m,n,solid,a:[]}}
function skEmit(k,o){const p=SKP[k];if(!p)return;if(p.a.length>=p.n)p.a.shift();p.a.push({t:0,l:.6,x:0,y:0,z:0,vx:0,vy:0,vz:0,g:0,dr:0,s0:.3,s1:.3,r:Math.random()*6.28,vr:0,c:'#ffffff',...o})}
function skParts(dt){for(const k in SKP){const p=SKP[k];if(!p.a.length){if(p.m.visible){p.m.visible=false;p.m.count=0}continue}let n=0;
  for(let i=0;i<p.a.length;){const q=p.a[i];q.t+=dt;if(q.t>=q.l){p.a.splice(i,1);continue}q.vy-=q.g*dt;const f=Math.exp(-q.dr*dt);q.vx*=f;q.vz*=f;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.g&&q.y<.06){q.y=.06;if(p.solid){q.vy*=-.35;q.vx*=.6;q.vz*=.6}else if(q.sp){if(Math.random()<.4)skEmit('drop',{x:q.x,y:.1,z:q.z,vx:rr(1.2),vy:1.4,vz:rr(1.2),g:9,l:.25,s0:.10,s1:.05,c:q.c});q.t=q.l}}
    const u=q.t/q.l,s=(q.s0+(q.s1-q.s0)*u)*Math.min(1,u*9)*(u>.65?(1-u)/.35:1);q.r+=q.vr*dt;
    if(p.solid){skE.set(q.r,q.r*1.7,q.r*.6);skQ.setFromEuler(skE)}else{skE.set(0,0,q.r);skQ.setFromEuler(skE).premultiply(CAM.quaternion)}
    skM.compose(skV.set(q.x,q.y,q.z),skQ,skS.set(s*(q.sx||1),s,s));p.m.setMatrixAt(n,skM);p.m.setColorAt(n,skC.set(q.c));n++;i++}
  p.m.count=n;p.m.visible=n>0;p.m.instanceMatrix.needsUpdate=true;p.m.instanceColor.needsUpdate=true}}

let SKO=null;
function skMesh(){if(SKO)return SKO;const pl=new THREE.PlaneGeometry(1,1),spr=(t,o={})=>new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:false,...o});
  skPool('drop',110,pl,spr(canvasTex(64,64,x=>{const g=x.createRadialGradient(26,24,3,32,32,28);g.addColorStop(0,'#ffffff');g.addColorStop(.35,'#a9efff');g.addColorStop(.8,'#35a8f2');g.addColorStop(1,'#1a6fd0');x.fillStyle=g;x.beginPath();x.arc(32,32,27,0,7);x.fill();x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.ellipse(22,20,6,8,.6,0,7);x.fill()})));
  skPool('puff',80,pl,spr(canvasTex(128,128,x=>{for(const[a,b,r]of[[64,70,40],[40,66,26],[88,64,28],[56,42,26],[80,46,22],[64,92,24]]){const g=x.createRadialGradient(a-r*.3,b-r*.4,1,a,b,r);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.6,'rgba(226,226,226,.8)');g.addColorStop(1,'rgba(190,190,190,0)');x.fillStyle=g;x.beginPath();x.arc(a,b,r,0,7);x.fill()}}),{opacity:.56}));
  skPool('flame',90,pl,spr(canvasTex(64,64,x=>{const g=x.createRadialGradient(32,36,2,32,34,28);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.moveTo(32,2);x.bezierCurveTo(50,22,60,34,54,46);x.bezierCurveTo(48,62,16,62,10,46);x.bezierCurveTo(4,34,22,24,32,2);x.fill()}),{blending:THREE.AdditiveBlending}));
  skPool('flake',120,pl,spr(canvasTex(64,64,x=>{x.translate(32,32);x.strokeStyle='#fff';x.lineCap='round';x.lineWidth=5;for(let i=0;i<6;i++){x.rotate(Math.PI/3);x.beginPath();x.moveTo(0,0);x.lineTo(0,-27);x.moveTo(-8,-22);x.lineTo(0,-14);x.lineTo(8,-22);x.stroke()}})));
  skPool('leaf',50,pl,spr(canvasTex(64,64,x=>{x.fillStyle='#fff';x.beginPath();x.moveTo(6,32);x.quadraticCurveTo(28,4,58,32);x.quadraticCurveTo(28,60,6,32);x.fill();x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=3;x.beginPath();x.moveTo(8,32);x.lineTo(54,32);x.stroke()}),{side:THREE.DoubleSide}));
  skPool('rock',48,new THREE.DodecahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:.95,flatShading:true}),true);
  const O=SKO={};
  // 테니스공
  {const t=canvasTex(512,256,(x,w,h)=>{x.fillStyle='#d3ea32';x.fillRect(0,0,w,h);for(let i=0;i<5200;i++){x.strokeStyle=i%2?'rgba(250,255,170,.55)':'rgba(120,150,20,.38)';x.lineWidth=1.3;const a=Math.random()*w,b=Math.random()*h;x.beginPath();x.moveTo(a,b);x.lineTo(a+rr(5),b+rr(5));x.stroke()}for(const[c,l]of[['rgba(110,135,20,.6)',24],['#ffffff',15]]){x.strokeStyle=c;x.lineWidth=l;x.beginPath();for(let i=-4;i<=w+4;i+=4)x.lineTo(i,h/2+Math.sin(i/w*12.566)*h*.27);x.stroke()}});
    O.ball=new THREE.Mesh(new THREE.SphereGeometry(1,32,22),new THREE.MeshStandardMaterial({map:t,roughness:.9}));O.ball.castShadow=true;O.ball.visible=false;O.ball2=O.ball.clone();SC.add(O.ball,O.ball2)}
  // 회오리
  {const P=[];for(let i=0;i<=14;i++){const u=i/14;P.push(new THREE.Vector2(.22+1.9*Math.pow(u,1.35)+.07*Math.sin(u*19),u*5.2))}const g=new THREE.LatheGeometry(P,30),t=canvasTex(256,256,(x,w,h)=>{x.lineCap='round';for(let i=0;i<46;i++){const y=Math.random()*h,a=Math.random()*w,l=60+Math.random()*150;x.strokeStyle=`rgba(${i%3?'255,255,255':'150,240,220'},${.25+Math.random()*.6})`;x.lineWidth=2+Math.random()*11;for(const o of[-w,0,w]){x.beginPath();x.moveTo(a+o,y);x.lineTo(a+o+l,y-l*.16);x.stroke()}}});t.wrapS=THREE.RepeatWrapping;
    O.tw=new THREE.Group();for(const[s,c,o]of[[1,'#d6fff2',.85],[.72,'#7fe6cf',.9]]){const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:t,color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,fog:false}));m.scale.set(s,1,s);m.renderOrder=6;O.tw.add(m)}O.tw.visible=false;SC.add(O.tw)}
  // 번개와 바닥 발자국
  {const mk=s=>canvasTex(128,512,x=>{const R=()=>(s=(s*16807)%2147483647)/2147483647,z=(a,b,y0,y1,w,d)=>{const L=[[a,y0]];for(let y=y0+22;y<y1;y+=18+R()*22){L.push([a+(b-a)*(y-y0)/(y1-y0)+(R()-.5)*44,y]);if(d&&R()<.28){const q=L[L.length-1];z(q[0],q[0]+(R()-.5)*90,q[1],Math.min(y1,q[1]+60+R()*80),w*.45,0)}}L.push([b,y1]);for(const[c,k]of[['rgba(150,90,255,.30)',5],['rgba(255,226,90,.75)',2.3],['#ffffff',1]]){x.strokeStyle=c;x.lineWidth=w*k;x.lineJoin='round';x.beginPath();L.forEach(p=>x.lineTo(...p));x.stroke()}};z(64+(R()-.5)*50,64,0,505,6,1)}),T=[mk(11),mk(97)],pw=canvasTex(128,128,x=>{const g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(190,140,255,.75)');g.addColorStop(1,'rgba(120,60,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);x.fillStyle='#fff6b0';for(const[a,b,p,q,r]of[[64,80,23,18,0],[32,58,9,13,-.4],[51,36,10,14,-.1],[77,36,10,14,.1],[96,58,9,13,.4]]){x.beginPath();x.ellipse(a,b,p,q,r,0,7);x.fill()}});
    const bg=new THREE.PlaneGeometry(3.4,13);bg.translate(0,6.5,0);O.bolt=Array.from({length:7},(_,i)=>{const g=new THREE.Group(),b=new THREE.Mesh(bg,spr(T[i%2],{blending:THREE.AdditiveBlending,side:THREE.DoubleSide})),f=new THREE.Mesh(waveG0,spr(pw));b.renderOrder=9;f.position.y=.07;f.scale.setScalar(3.4);f.rotation.y=Math.PI;g.add(b,f);g.visible=false;SC.add(g);return{g,b,f,t:9}})}
  // 얼음 기둥과 서리 바닥
  {const L=[];for(const[x,z,h,r,a,b]of[[0,.05,1.9,.42,0,0],[.48,.1,1.25,.30,0,-.38],[-.46,.15,1.35,.30,0,.36],[.12,-.45,1.1,.28,-.4,0],[-.1,.52,1.05,.27,.42,.05]]){const c=new THREE.CylinderGeometry(r*.8,r,h*.72,6),t=new THREE.ConeGeometry(r*.8,h*.42,6);c.translate(0,h*.36,0);t.translate(0,h*.93,0);for(const q of[c,t]){q.rotateX(a);q.rotateZ(b);q.translate(x,0,z);L.push([q])}}
    const g=merge(L),m=new THREE.MeshStandardMaterial({color:'#c8f1ff',roughness:.12,metalness:.1,emissive:'#3f9be0',emissiveIntensity:.55,transparent:true,opacity:.68,flatShading:true});O.ice=Array.from({length:16},()=>{const q=new THREE.Mesh(g,m);q.visible=false;q.renderOrder=5;SC.add(q);return q});
    O.frost=new THREE.Mesh(waveG0,spr(canvasTex(256,256,x=>{const g=x.createRadialGradient(128,128,10,128,128,126);g.addColorStop(0,'rgba(240,252,255,.9)');g.addColorStop(.7,'rgba(176,226,255,.62)');g.addColorStop(1,'rgba(150,214,255,0)');x.fillStyle=g;x.fillRect(0,0,256,256);x.strokeStyle='rgba(255,255,255,.75)';x.lineWidth=2;for(let i=0;i<46;i++){const a=Math.random()*6.28,r=20+Math.random()*85,p=128+Math.cos(a)*r,q=128+Math.sin(a)*r;for(let k=0;k<3;k++){const c=a+k*1.05;x.beginPath();x.moveTo(p-Math.cos(c)*10,q-Math.sin(c)*10);x.lineTo(p+Math.cos(c)*10,q+Math.sin(c)*10);x.stroke()}}})));O.frost.visible=false;O.frost.position.y=.06;SC.add(O.frost)}
  // 땅굴 흙더미
  {const L=[],c=new THREE.SphereGeometry(1,16,8,0,6.2832,0,1.5708);c.scale(1.05,.55,1.05);L.push([c]);for(let i=0;i<9;i++){const d=new THREE.DodecahedronGeometry(.16+.1*(i%3),0),a=i*.7;d.translate(Math.cos(a)*.95,.08+.05*(i%2),Math.sin(a)*.95);L.push([d])}O.mound=new THREE.Mesh(merge(L),new THREE.MeshStandardMaterial({color:'#8a5330',roughness:1,flatShading:true}));O.mound.castShadow=true;O.mound.visible=false;SC.add(O.mound)}
  {const g=new THREE.RingGeometry(.90,1,44);g.rotateX(-Math.PI/2);O.bf=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:'#ffb03a',transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));O.bf.visible=false;O.bf.position.y=.07;SC.add(O.bf)}
  skEmit('rock',{y:-6,l:.2});return O}
const live=m=>m.st!=='die'&&m.st!=='in'&&RPG.M.includes(m),foes=(x,z,r)=>RPG.M.filter(m=>m.st!=='die'&&m.st!=='in'&&Math.hypot(m.x-x,m.z-z)-m.r<r).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
const skAdd=e=>{e.t=0;SKE.push(e);return e};
function skStep(dt){for(let i=SKE.length;i--;){const e=SKE[i];e.t+=dt;if(e.step(dt)){SKE.splice(i,1);e.end&&e.end()}}skParts(dt);if(!SKO)return;
  for(const b of SKO.bolt)if(b.g.visible){b.t+=dt;const u=b.t/.55;if(u>=1)b.g.visible=false;else{b.b.visible=b.t<.20&&!(b.t>.07&&b.t<.10);b.b.material.opacity=1-b.t/.26;b.f.material.opacity=1-u*u;b.f.scale.setScalar(3.4*(.7+.3*Math.min(1,u*7)))}}
  const B=SKO.bf;B.visible=P.bf>0&&!P.dead&&!(P.bf<1.6&&Math.sin(P.bf*22)<-.2);if(B.visible){B.position.x=D.x;B.position.z=D.z;B.scale.setScalar(.75+1.15*P.bf/8);B.material.opacity=.95}
  if(P.bf>0){P.bf-=dt;if(Math.random()<dt*9){const a=Math.random()*6.28;spawn(Math.random()<.35?'heart':'star',D.x+Math.cos(a)*.8,.2+Math.random()*.6,D.z+Math.sin(a)*.8,0,1.5,0,.7,.24)}}}
function skClear(){for(const e of SKE)e.end&&e.end();SKE.length=0;for(const k in SKP){SKP[k].a.length=0;SKP[k].m.visible=false;SKP[k].m.count=0}P.bf=P.dead?0:P.bf;if(SKO){SKO.bf.visible=false;for(const b of SKO.bolt)b.g.visible=false}}
const soft={kb:.6,sk:1,so:1};
// 동작: 몸을 움직이고 알맞은 때에 효과를 냄. l은 스킬 단계
const SKA={
  shake(A,dt,u){D.moveK=.35;if(!A.a){A.a=1;D.shake=0}const n=Math.floor(A.t/.26);if(n>A.hit&&n<4){A.hit=n;const l=S.sk[4];sfx('splat');cam.shake=Math.max(cam.shake,.2);ringFx(D.x,D.z,5.6,'#9fe8ff',.42);
      for(let i=0;i<32;i++){const a=i/32*6.283+rr(.12),v=8+Math.random()*4.5;skEmit('drop',{x:D.x+Math.sin(a)*.5,y:.8+Math.random()*.8,z:D.z+Math.cos(a)*.5,vx:Math.sin(a)*v,vy:1.5+Math.random()*3,vz:Math.cos(a)*v,g:11,l:.75,s0:.42+Math.random()*.34,s1:.30,sp:1})}
      for(const m of foes(D.x,D.z,5.6)){const d=Math.hypot(m.x-D.x,m.z-D.z);later(d/13,()=>{if(live(m)){hit(m,.80+.14*l,{kb:2.4,sk:1});m.slow=Math.max(m.slow,3);m.wet=3}})}}return{}},
  gas(A,dt,u){D.moveK=.2;if(!A.hit&&A.t>.16){A.hit=1;const l=S.sk[5],mt=SKP.puff.m.material;let x=D.x-Math.sin(D.yaw)*.5,z=D.z-Math.cos(D.yaw)*.5;const T=4.6+l*.12,R=3.5;sfx('fart');D.v=7;cam.shake=Math.max(cam.shake,.3);ringFx(x,z,R,'#c9ef5a',.45);
      const P1=(r,v)=>{const a=Math.random()*6.28,q=Math.sqrt(Math.random())*r;skEmit('puff',{x:x+Math.cos(a)*q,y:.25+Math.random()*.75,z:z+Math.sin(a)*q,vx:Math.cos(a)*v,vy:.25+Math.random()*.3,vz:Math.sin(a)*v,dr:2,l:1.5+Math.random()*.8,s0:1.5,s1:2.9,vr:rr(.9),c:pick(['#d9f06a','#b6dc46','#9cc93a','#eef79a'])})};for(let i=0;i<20;i++)P1(.6,3.6);for(let i=0;i<22;i++)P1(R*.8,.3);
      let k=0,e=0;skAdd({step(dt){if(this.t>T){if(TR.has('gas'))gasBoom(x,z,l);return true}mt.opacity=.62-.26*ss(.4,1.1,this.t);{const m=foes(x,z,14)[0];if(m){const dx=m.x-x,dz=m.z-z,q=Math.hypot(dx,dz);if(q>.6){const v=Math.min(q,1.7*dt);x+=dx/q*v;z+=dz/q*v;for(const p of SKP.puff.a){p.x+=dx/q*v*.8;p.z+=dz/q*v*.8}}}}e+=dt*(this.t<T-1?20:6);while(e>1){e--;P1(R*.85,.15)}if(this.t>k*.5+.25){k++;for(const m of foes(x,z,R)){hit(m,.44+.08*l,soft);m.slow=Math.max(m.slow,.8)}}},end(){mt.opacity=.56}})}return{lg:A.t<.16?-.25:.3*(1-u),hx:A.t<.16?.15:-.2}},
  cheer(A,dt,u){D.moveK=.01;D.happy=2;if(!A.hit&&u>.18){A.hit=1;const l=S.sk[6],h=Math.round(ST.hp*(.20+.02*l));P.hp=Math.min(ST.hp,P.hp+h);P.bf=8;P.bk=1.2+.03*l;sfx('heal');num(D.x,2.6,D.z,'+'+h,'#8df08a',true);later(1.05,()=>num(D.x,2.8,D.z,'공격력 상승!','#ffd34d',true));ringFx(D.x,D.z,3,'#ff9ac0',.55);later(.15,()=>ringFx(D.x,D.z,2,'#ffffff',.5));for(let i=0;i<14;i++){const a=i*.449;spawn('heart',D.x+Math.cos(a)*1.2,.4+Math.random()*.8,D.z+Math.sin(a)*1.2,Math.cos(a)*.6,1.6+Math.random(),Math.sin(a)*.6,1.1,.34)}rhud()}
      D.standW=u<.86?1:0;D.wx=.35+.55*Math.sin(A.t*19);D.wa=.3*Math.sin(A.t*19);return{lg:-.05,hx:-.2}},
  dig(A,dt,u){const t=A.t,O=skMesh();D.moveK=.01;D.v=0;P.inv=Math.max(P.inv,.25);
    const dirt=(n,x,z,v)=>{for(let i=0;i<n;i++){const a=Math.random()*6.28,q=v*(.35+Math.random()*.7);skEmit('rock',{x:x+Math.cos(a)*.5,y:.25,z:z+Math.sin(a)*.5,vx:Math.cos(a)*q,vy:v*(.7+Math.random()*.8),vz:Math.sin(a)*q,g:17,l:.85,s0:.10+Math.random()*.16,s1:.10,vr:rr(9),c:pick(['#8a5330','#a86f42','#6a3c22'])})}};
    if(!A.a){A.a=1;A.x=D.x;A.z=D.z;const m=foes(D.x,D.z,11)[0];A.m=m||null;A.tx=m?m.x:D.x+Math.sin(D.yaw)*4.5;A.tz=m?m.z:D.z+Math.cos(D.yaw)*4.5;sfx('dig');dirt(8,D.x,D.z,4)}
    if(t<.28){const q=t/.28;D.air=true;D.fly=q<.35?.5*Math.sin(q/.35*Math.PI):-2.6*((q-.35)/.65)**1.4;D.wx=.9;if(Math.random()<dt*50)dirt(1,D.x,D.z,3.5);return{hx:.7,lg:.2}}
    if(t<.80){const q=(t-.28)/.52,w=ss(0,1,q);if(A.m&&live(A.m)){A.tx=A.m.x;A.tz=A.m.z}const R=(D.arena||99)-.5,h=Math.hypot(A.tx,A.tz);if(h>R){A.tx*=R/h;A.tz*=R/h}D.air=true;D.fly=-2.6;D.x=A.x+(A.tx-A.x)*w;D.z=A.z+(A.tz-A.z)*w;const o=O.mound;o.visible=true;o.position.set(D.x,0,D.z);o.scale.setScalar(.75+.10*Math.sin(t*60));o.rotation.y=t*7;if(Math.random()<dt*34)dirt(1,D.x,D.z,2.6);cam.shake=Math.max(cam.shake,.10);return{}}
    if(!A.hit){A.hit=1;const l=S.sk[7];O.mound.visible=false;sfx('boom');cam.shake=Math.max(cam.shake,.6);dirt(26,D.x,D.z,8);puff(D.x,D.z,9,1.5);ringFx(D.x,D.z,3.3,'#ffd59a',.4);ringFx(D.x,D.z,2.1,'#ffffff',.3);CRK.t=0;CRK.visible=true;CRK.position.set(D.x,.07,D.z);CRK.material.color.set('#ffb45a');for(const m of foes(D.x,D.z,3.1)){hit(m,3.4+.55*l,{kb:5,big:1,stun:1.1,sk:1,ln:3});if(!m.boss&&!m.K.heavy&&m.st!=='die')m.hv=9.5}if(TR.has('dig'))for(let i=0;i<6;i++){const a=i*1.047,r=i%2?2.2:.9;FALL.push({x:D.x+Math.cos(a)*r,z:D.z+Math.sin(a)*r,t:-.35-i*.07,m:null,k:.5})}}
    const q=cl((t-.80)/.50);if(q<1){D.air=true;D.fly=-1.6*(1-q)*Math.max(0,1-q*6)+3.1*Math.sin(Math.PI*Math.min(1,q));D.wx=-1.0;return{hx:-.5,lg:-.2}}
    if(D.air){D.fly=null;D.air=false;D.y=0;D.vy=0;D.land=1;for(const L of LEGS){neutral(L,L.p);L.down=true}puff(D.x,D.z,4,1)}return{}},
  ball(A,dt,u){D.moveK=.2;const hy=u<.35?-1.0*ss(0,.35,u):-1.0+2.0*ss(.35,.55,u);if(!A.hit&&u>.45){A.hit=1;const l=S.sk[8],O=skMesh(),N=4+Math.floor(l/2);const go=(b,mu,f0)=>{const done=new Map();let ty=.95;const aim=()=>{const b=m.boss||m.K.heavy;x1=m.x;z1=m.z-(b?m.r*.75:0);ty=cl(m.K.top*m.k*.85,.95,m.boss?3.6:1.9)};let x0=D.x+Math.sin(D.yaw)*1.1,z0=D.z+Math.cos(D.yaw)*1.1,y0=1.5,m=null,x1,z1,n=0,sq=0;sfx('throw');
      const next=()=>{const L=foes(x0,z0,9).sort((a,b)=>(done.get(a)||0)-(done.get(b)||0));m=(n===0&&L[f0])||L[0]||null;if(m)aim();else if(n===0){x1=D.x+Math.sin(D.yaw+f0*.5)*6;z1=D.z+Math.cos(D.yaw+f0*.5)*6}else return false;return true};
      let T=0,ok=next();if(ok)skAdd({step(dt){if(sq>0){sq-=dt;const f=Math.max(0,sq/.09);b.scale.set(.82*(1+.35*f),.82*(1-.42*f),.82*(1+.35*f));if(sq>0)return}T+=dt/(n?.34:.28);if(m&&live(m))aim();else ty=.95;const q=Math.min(1,T);b.visible=true;b.scale.setScalar(.82);b.position.set(x0+(x1-x0)*q,Math.max(.8,y0*(1-q)+ty*q+(n?3.1:1.2)*4*q*(1-q)),z0+(z1-z0)*q);b.rotation.x+=dt*11;b.rotation.z+=dt*5;if(Math.random()<dt*40)spawn('star',b.position.x+rr(.4),b.position.y+rr(.4),b.position.z+rr(.4),0,0,0,.35,.3);
          if(q>=1){sq=.09;n++;sfx('boing',n);ringFx(x1,z1,2.1,'#eaff7a',.28);puff(x1,z1,2,.9);for(const e of foes(x1,z1,1.5)){hit(e,mu*(1.75+.30*l)*(e===m?((done.get(m)||0)>1?.7:1):.55),{kb:4,big:1,sk:1,a:Math.atan2(e.x-x0,e.z-z0),ln:e===m?2:1})}if(m)done.set(m,(done.get(m)||0)+1);x0=x1;z0=z1;y0=ty;T=0;if(!m||n>=N||!next()){const a=Math.random()*6.28;let v=6;this.step=dt=>{v-=18*dt;b.position.y+=v*dt;b.position.x+=Math.sin(a)*3*dt;b.position.z+=Math.cos(a)*3*dt;b.scale.multiplyScalar(Math.exp(-dt*3.4));return b.position.y<.1}}}},end(){b.visible=false}})};go(O.ball,1,0);if(TR.has('ball'))later(.16,()=>{if(!P.dead){sfx('throw');go(O.ball2,.35,1)}})}return{hy,by:hy*.5,lg:.2*Math.sin(u*3.14)}},
  bolt(A,dt,u){D.moveK=.01;D.standW=u<.84?1:0;D.wx=-1.25+(u>.45?.5*ss(.45,.6,u):0);D.wa=.15;if(!A.hit&&u>.34){A.hit=1;const l=S.sk[9],O=skMesh(),N=4+Math.floor(l/2),L=foes(D.x,D.z,11),Q=[];for(let i=0;L.length&&i<N;i++)Q.push(L[i%L.length]);if(!L.length)for(let i=0;i<4;i++)Q.push(null);D.bark=0;D.barks=2;
      Q.forEach((m,i)=>later(.13*i,()=>{const ok=m&&live(m),x=ok?m.x:D.x+rr(5),z=ok?m.z:D.z+rr(5);if(m&&!ok){const r=foes(D.x,D.z,11)[0];if(!r)return;m=r;return strike(r.x,r.z,r,i===N-1)}strike(x,z,ok?m:null,i===N-1)}));
      const cnt=new Map(),strike=(x,z,m,big)=>{const c=cnt.get(m)||0;cnt.set(m,c+1);const b=O.bolt[A.bi=((A.bi||0)+1)%7];b.t=0;b.g.visible=true;b.g.position.set(x,0,z);b.b.rotation.y=Math.PI;b.b.scale.set((Math.random()<.5?1:-1)*(big?1.9:1),1,1);if(big){ringFx(x,z,3.2,'#ffffff',.34);sfx('boom');cam.shake=Math.max(cam.shake,.55)}sfx('zap');cam.shake=Math.max(cam.shake,.34);ringFx(x,z,1.9,'#ffe86a',.26);for(let k=0;k<5;k++)spawn('star',x,.5,z,rr(5),1+Math.random()*3,rr(5),.4,.34);for(const e of foes(x,z,1.1))hit(e,(2.1+.36*l)*(big?1.5:1)*(e===m?(c>2?.7:1):.6),{kb:1.5,big:1,stun:.8,sk:1,zap:1,ln:e===m?2:1})}}return{hx:-.5}},
  snow(A,dt,u){D.moveK=.01;if(!A.hit&&u>.26){A.hit=1;const l=S.sk[10],O=skMesh(),x=D.x,z=D.z,R=7,T=2.3+.14*l;D.bark=0;D.barks=2;sfx('freeze');cam.shake=Math.max(cam.shake,.45);ringFx(x,z,R,'#dff6ff',.55);ringFx(x,z,R*.65,'#ffffff',.4);const f=O.frost;f.visible=true;f.position.set(x,.06,z);
      const V_=[];let ii=0;for(const m of foes(x,z,R)){const d=Math.hypot(m.x-x,m.z-z);later(d*.035,()=>{if(!live(m))return;hit(m,1.5+.28*l,{kb:0,big:1,stun:m.boss?0:T,sk:1});if(m.st==='die')return;if(m.boss){m.slow=Math.max(m.slow,4);m.lag=4;return}m.frz=T;m.slow=Math.max(m.slow,T);if(m.st==='wind'||m.st==='hit')m.st='go';m.wind=m.str=0;m.tr=0;m.dsh=0;m.cd=Math.max(m.cd,T+.1,.8);const c=O.ice[ii++];if(c){c.visible=true;c.rotation.y=Math.random()*6}V_.push({m,c,t:0})})}
      let e=0;const brk=v=>{const m=v.m;v.d=1;if(v.c)v.c.visible=false;m.frz=0;for(let i=0;i<7;i++)skEmit('rock',{x:m.x+rr(.5),y:.5+Math.random(),z:m.z+rr(.5),vx:rr(5),vy:2+Math.random()*3,vz:rr(5),g:15,l:.6,s0:.13,s1:.05,vr:8,c:'#c9f1ff'});sfx('crack');if(live(m)){m.cd=Math.max(m.cd,.6);hit(m,1.0+.18*l,{kb:3,sk:1})}};
      skAdd({burst(){for(const v of V_)if(!v.d)brk(v)},step(dt){const k=Math.min(1,this.t*5)*(this.t>T?Math.max(0,1-(this.t-T)/.5):1);f.scale.setScalar(R*2.1*(.5+.5*Math.min(1,this.t*5)));f.material.opacity=.85*k;if(this.t<T){e+=dt*(this.t<.8?95:26);while(e>1){e--;const a=Math.random()*6.28,r=Math.sqrt(Math.random())*R;skEmit('flake',{x:x+Math.cos(a)*r,y:this.t<.8?.5+Math.random()*3.5:4,z:z+Math.sin(a)*r,vx:-Math.sin(a)*4,vy:-1.6,vz:Math.cos(a)*4,l:1.1,s0:.22+Math.random()*.24,s1:.2,vr:rr(4),c:Math.random()<.6?'#ffffff':'#bfe9ff'})}}
          for(const v of V_){if(v.d)continue;v.t+=dt;const m=v.m,s=Math.min(1,v.t*9)*(m.r*1.15+.25);if(v.c){v.c.position.set(m.x,m.hy||0,m.z);v.c.scale.set(s,s*Math.max(.8,m.K.top*m.k/1.75/Math.max(.5,m.r)),s);}if(!live(m)||m.frz<=0)brk(v)}
          return this.t>T+.6},end(){f.visible=false;for(const v of V_)if(!v.d){if(v.c)v.c.visible=false;v.m.frz=0}}})}return{hx:-.55,lg:-.1}},
  twist(A,dt,u){D.spin=true;D.moveK=.01;D.yaw+=dt*22*Math.sin(Math.min(1,u)*Math.PI);if(!A.hit&&u>.4){A.hit=1;const l=S.sk[11],g=skMesh().tw,m0=foes(D.x,D.z,10)[0],a0=m0?Math.atan2(m0.x-D.x,m0.z-D.z):A.yaw;let x=D.x+Math.sin(a0)*1.8,z=D.z+Math.cos(a0)*1.8,a=a0,k=0,e=0;const T=3.4+.1*l,R=4.6,hot=TR.has('twist');sfx('wind');g.children[0].material.color.set(hot?'#ffcf8a':'#d6fff2');g.children[1].material.color.set(hot?'#ff7a2a':'#7fe6cf');
      skAdd({step(dt){if(this.t>T){for(const m of foes(x,z,3.4)){hit(m,1.4+.25*l,{kb:7,big:1,sk:1,a:Math.atan2(m.x-x,m.z-z)});if(!m.boss&&!m.K.heavy&&m.st!=='die')m.hv=6}ringFx(x,z,3.6,'#c9fff0',.4);return true}
          const m=foes(x,z,12)[0];if(m)a+=angd(Math.atan2(m.x-x,m.z-z)-a)*damp(3,dt);const v=m&&Math.hypot(m.x-x,m.z-z)<.5?.2:2.6;x+=Math.sin(a)*v*dt;z+=Math.cos(a)*v*dt;const h=Math.hypot(x,z),L=(D.arena||99)-1.5;if(h>L){x*=L/h;z*=L/h}
          const s=Math.min(1,this.t*3)*Math.min(1,(T-this.t)*4);g.visible=true;g.position.set(x,0,z);g.scale.set(s,s,s);g.rotation.z=.07*Math.sin(this.t*5);g.children[0].rotation.y-=dt*13;g.children[1].rotation.y-=dt*19;
          for(const q of foes(x,z,R)){const dx=x-q.x,dz=z-q.z,d=Math.hypot(dx,dz)||1,w=(q.boss?1.5:q.K.heavy?8:24)*dt*(1-.5*d/R);q.vx+=dx/d*w-dz/d*w*.5;q.vz+=dz/d*w+dx/d*w*.5}
          e+=dt*24;while(e>1){e--;const b=Math.random()*6.28,r=.6+Math.random()*1.6;if(hot&&Math.random()<.7)skEmit('flame',{x:x+Math.cos(b)*r,y:.2+Math.random()*3.4,z:z+Math.sin(b)*r,vx:-Math.sin(b)*5,vy:3,vz:Math.cos(b)*5,l:.5,s0:.9,s1:.3,vr:5,c:pick(['#ffdf7a','#ff9a3a','#ff5a1e'])});skEmit(PARK.visible&&Math.random()<.7?'leaf':'puff',{x:x+Math.cos(b)*r,y:.2+Math.random()*3,z:z+Math.sin(b)*r,vx:-Math.sin(b)*6,vy:2.4,vz:Math.cos(b)*6,l:.6,s0:.34,s1:.2,vr:9,c:pick(['#9fd84a','#6fb83a','#e9ffd0'])})}
          if(this.t>k*.3+.2){k++;for(const q of foes(x,z,2.3)){hit(q,(.50+.09*l)*(hot?1.25:1),soft);if(hot)q.burn=2.4;if(!q.boss&&!q.K.heavy&&q.hv==null&&q.st!=='die'&&k%2)q.hv=3.6}}},end(){g.visible=false}})}return{}}
};
Object.assign(SFX,{
  fart(){const t=AC.currentTime;tone(t,'sawtooth',150,.22,.01,.16,95);tone(t+.13,'sawtooth',120,.20,.01,.30,62);hiss(t+.05,'lowpass',420,1.2,.20,.02,.42,160)},
  heal(){const t=AC.currentTime;[659,784,988,1319].forEach((f,i)=>tone(t+i*.07,'sine',f,.20,.01,.35))},
  dig(){const t=AC.currentTime;for(let i=0;i<5;i++)hiss(t+i*.07,'lowpass',700-i*60,.9,.28,.004,.06,260)},
  boing(n){const t=AC.currentTime;tone(t,'sine',260+n*40,.30,.004,.16,520+n*50);hiss(t,'lowpass',500,.8,.20,.003,.06,200)},
  zap(){const t=AC.currentTime;hiss(t,'highpass',2600,.6,.30,.002,.10,900);tone(t,'square',900,.10,.002,.10,90);hiss(t+.05,'lowpass',300,.9,.30,.01,.30,80)},
  freeze(){const t=AC.currentTime;hiss(t,'bandpass',3600,1.4,.20,.05,.7,1400);[2093,2637,3136].forEach((f,i)=>tone(t+.05+i*.06,'triangle',f,.09,.004,.3))},
  wind(){hiss(AC.currentTime,'bandpass',380,1.5,.28,.3,2.6,900)}});
/* ========== 25. 보스마다 다른 큰 기술 ========== */
// 예고 그림: 길(lane)과 부채꼴(sector), 퍼지는 고리(wave)
const TEL=[],telG={lane:fanG,sec:(()=>{const g=new THREE.CircleGeometry(1,28,Math.PI/2-.78,1.56);g.rotateX(-Math.PI/2);g.rotateY(Math.PI);return g})(),ring:(()=>{const g=new THREE.RingGeometry(.90,1,56);g.rotateX(-Math.PI/2);return g})()};
function tel(k,x,z,a,w,l,t,c='#ff4a3a'){let q=TEL.find(o=>!o.on&&o.k===k);if(!q){q={k,m:new THREE.Mesh(telG[k],new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide})),n:new THREE.Mesh(telG[k],new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide}))};q.m.renderOrder=8;q.n.renderOrder=9;SC.add(q.m,q.n);TEL.push(q)}
  Object.assign(q,{on:1,t:0,l:t,w,len:l});for(const o of[q.m,q.n]){o.material.color.set(c);o.visible=true;o.position.set(x,.07,z);o.rotation.y=a}q.n.position.y=.09;return q}
function telStep(dt){for(const q of TEL)if(q.on){q.t+=dt;const u=q.t/q.l;if(u>=1){q.on=0;q.m.visible=q.n.visible=false;continue}if(q.k==='ring')continue;q.m.scale.set(q.w,1,q.len);q.m.material.opacity=.30;const v=Math.max(.02,u);if(q.k==='lane')q.n.scale.set(q.w,1,q.len*v);else q.n.scale.set(q.w*v,1,q.len*v);q.n.material.opacity=.38}}
function telClear(){for(const q of TEL){q.on=0;q.m.visible=q.n.visible=false}}
const bHurt=(m,k)=>hurt(m.at*k,m.x,m.z,m),lockA=m=>Math.atan2(D.x-m.x,D.z-m.z),inR=(x,z,r)=>Math.hypot(D.x-x,D.z-z)<r&&D.y<.7,bClamp=m=>{const R=(D.arena||99)-1,h=Math.hypot(m.x,m.z);if(h>R){m.x*=R/h;m.z*=R/h}};
const boomAt=(x,z,r,c)=>{ringFx(x,z,r,c,.34);puff(x,z,5,1.2);sfx('slam');cam.shake=Math.max(cam.shake,.42)};
// 각 함수는 (m, 지난 시간, dt)를 받아 끝나면 true. A는 그 기술의 기억
const BSP={
  slime(m,t,dt,A){                                           // 높이 뛰어 그림자 위로 떨어지기
    if(t<.45){m.wind=t/.45;return}if(!A.a){A.a=1;A.x0=m.x;A.z0=m.z;A.x=D.x;A.z=D.z;ringFx(A.x,A.z,3.0,'#ff4a3a',1.15,1);sfx('jump');puff(m.x,m.z,6,1.3);m.wind=0}
    const q=cl((t-.45)/1.15);if(q<1){m.hv=null;m.hy=7.5*Math.sin(Math.PI*q);const e=q*q*(3-2*q);m.x=A.x0+(A.x-A.x0)*e;m.z=A.z0+(A.z-A.z0)*e;return}
    m.hy=0;if(!A.b){A.b=1;m.sq=.17;boomAt(m.x,m.z,3.6,'#8dff9a');if(m.slime)goo(m,1.6);if(inR(m.x,m.z,3.1))bHurt(m,1.25);if(RPG.M.length<6)for(let i=0;i<2;i++)spawnMon('slime',m.x+rr(3),m.z+rr(3))}return t>2.1},
  mush(m,t,dt,A){                                            // 포자 폭탄 두 번
    m.wind=t<.5?t/.5:Math.max(0,m.wind-dt*3);for(let v=0;v<2;v++)if(t>.3+v*1.25&&(A.n||0)<=v){A.n=v+1;const L=[[D.x,D.z]],b=Math.random()*6.28;for(let i=0;i<3;i++)L.push([D.x+Math.cos(b+i*2.09)*(3.0+Math.random()),D.z+Math.sin(b+i*2.09)*(3.0+Math.random())]);for(const[x,z]of L){ringFx(x,z,1.75,'#c95ae0',1.0,1);later(1.0,()=>{if(m.st==='die'||run.phase!=='fight')return;ringFx(x,z,1.9,'#e9a0ff',.3);for(let i=0;i<9;i++)skEmit('puff',{x:x+rr(.9),y:.3+Math.random()*.6,z:z+rr(.9),vx:rr(2),vy:.9,vz:rr(2),dr:2,l:.9,s0:.9,s1:1.9,c:pick(['#d07af0','#b65ad8','#f0b0ff'])});if(inR(x,z,1.85))hurt(m.at*.85,x,z,null)})}later(1.0,()=>sfx('splat'))}return t>2.9},
  skel(m,t,dt,A){                                            // 한 걸음씩 다가오며 넓게 세 번 베기
    const n=t<1.25?0:t<2.2?1:2,w=n?.62:.92,u=t-(n?.3+n*.95:0);if(A.n!==n){A.n=n;A.h=0;A.ang=lockA(m);m.yaw=A.ang;const q=Math.hypot(D.x-m.x,D.z-m.z);A.go=cl(q-3.0,0,2.6);tel('sec',m.x+Math.sin(A.ang)*A.go*.5,m.z+Math.cos(A.ang)*A.go*.5,A.ang,5.2,5.2,w)}
    m.yaw=A.ang;if(u<w){m.wind=u/w;m.x+=Math.sin(A.ang)*A.go*.5*dt/w;m.z+=Math.cos(A.ang)*A.go*.5*dt/w}else{m.wind=Math.max(0,m.wind-dt*9);m.str=Math.sin(Math.min(1,(u-w)/.25)*Math.PI);if(!A.h){A.h=1;sfx('swing',3);cam.shake=Math.max(cam.shake,.3);slashFx(m.x+Math.sin(A.ang)*2.6,1.4,m.z+Math.cos(A.ang)*2.6,n%2?.4:-.4,6.5,.2);const e=Math.hypot(D.x-m.x,D.z-m.z);if(e<5.3&&D.y<.9&&Math.abs(angd(lockA(m)-A.ang))<.84)bHurt(m,1)}}return t>3.15},
  dragon(m,t,dt,A){                                          // 부채꼴 불길
    if(!A.a){A.a=1;A.ang=lockA(m);tel('sec',m.x,m.z,A.ang,8,8,1.1);say('불을 뿜는다!')}m.yaw=A.ang;if(t<1.1){m.wind=t/1.1;return}m.wind=.3;m.str=.8;
    if(t<2.5){if(!A.b){A.b=1;sfx('fire',1)}if(Math.random()<dt*70)for(let i=0;i<2;i++){const a=A.ang+rr(.66),v=9+Math.random()*3;skEmit('flame',{x:m.x+Math.sin(A.ang)*m.r,y:1.0+rr(.3),z:m.z+Math.cos(A.ang)*m.r,vx:Math.sin(a)*v,vy:rr(.6),vz:Math.cos(a)*v,l:.72,s0:.5,s1:2.3,vr:rr(4),c:pick(['#ffdf7a','#ff9a3a','#ff5a1e','#ff7a2a'])})}
      A.k=(A.k||0)-dt;if(A.k<=0){A.k=.42;cam.shake=Math.max(cam.shake,.2);const e=Math.hypot(D.x-m.x,D.z-m.z);if(e<8&&Math.abs(angd(lockA(m)-A.ang))<.78&&D.y<1.2)bHurt(m,.6)}}else m.str=0;return t>2.9},
  bee(m,t,dt,A){return dashes(m,t,dt,A,3,13,.60)},
  spider(m,t,dt,A){                                          // 거미줄 바닥 깔기
    m.wind=t<.6?t/.6:0;if(t>.5&&!A.a){A.a=1;const b=Math.random()*6.28;for(let i=0;i<3;i++){const x=i?D.x+Math.cos(b+i*2.5)*3.4:D.x,z=i?D.z+Math.sin(b+i*2.5)*3.4:D.z;ringFx(x,z,2.1,'#e6e0ff',.8,1);later(.8,()=>{if(m.st==='die'||run.phase!=='fight')return;sfx('splat');if(inR(x,z,2.1))hurt(m.at*.5,x,z,null);webPad(x,z)})}}return t>1.7},
  mimic(m,t,dt,A){                                           // 금화 폭탄: 피하고 나면 금화가 남음
    m.wind=t<.5?t/.5:.4;for(let i=0;i<7;i++)if(t>.4+i*.17&&(A.n||0)<=i){A.n=i+1;const x=i%3?D.x+rr(4):D.x,z=i%3?D.z+rr(4):D.z;ringFx(x,z,1.45,'#ffb52e',.85,1);later(.85,()=>{if(m.st==='die'||run.phase!=='fight')return;boomAt(x,z,1.7,'#ffe27a');for(let k=0;k<5;k++)spawn('star',x,.5,z,rr(4),2+Math.random()*3,rr(4),.5,.34);if(inR(x,z,1.55))hurt(m.at*.8,x,z,null);else if(Math.random()<.45)drop('gold',x,z,Math.round(3+run.stage))})}return t>2.9},
  golem(m,t,dt,A){                                           // 뛰어넘어야 하는 충격파 두 개
    if(!A.tip){A.tip=1;const n=store.get('jTip',0);if(n<3){store.set('jTip',n+1);toast('충격파가 오면 점프!','#9fe8ff')}}for(let i=0;i<2;i++){const s=1.05+i*.85;if(t<s&&t>s-.85)m.wind=cl((t-s+.85)/.85);if(t>=s&&(A.n||0)<=i){A.n=i+1;m.wind=0;m.str=1;boomAt(m.x,m.z,3,'#ffb06a');const q=tel('ring',m.x,m.z,0,1,1,1.6,'#bff2ff'),x=m.x,z=m.z;let did=0;skAdd({step(d){const R=m.r+this.t*7.2;if(R>12.5||m.st==='die'){q.on=0;q.m.visible=q.n.visible=false;return true}q.on=1;q.t=0;q.m.scale.set(R,1,R);q.n.scale.set(R*.94,1,R*.94);q.m.material.opacity=.9*(1-R/14);q.n.material.opacity=.45*(1-R/14);if(Math.random()<d*40){const a=Math.random()*6.28;spawn('dust',x+Math.cos(a)*R,.2,z+Math.sin(a)*R,0,1,0,.4,.8)}if(!did&&Math.abs(Math.hypot(D.x-x,D.z-z)-R)<.45){if(D.y<.45&&P.inv<=0){did=1;hurt(m.at*.9,x,z,null)}}},end(){q.on=0;q.m.visible=q.n.visible=false}})}}m.str=Math.max(0,m.str-dt*3);return t>3.2}
};
function dashes(m,t,dt,A,N,L,w){const C=w+.34,n=Math.min(N-1,Math.floor(t/C)),u=t-n*C;if(A.n!==n){A.n=n;A.h=0;A.ang=lockA(m);A.x=m.x;A.z=m.z;tel('lane',m.x,m.z,A.ang,2.1,L,w);sfx('cue')}m.yaw=A.ang;if(u<w){m.wind=u/w;m.x-=Math.sin(A.ang)*dt*.8;m.z-=Math.cos(A.ang)*dt*.8}else{m.wind=.2;m.str=1;const v=L/.26*dt*(u<w+.26?1:0);m.x+=Math.sin(A.ang)*v;m.z+=Math.cos(A.ang)*v;bClamp(m);if(Math.random()<dt*50)puff(m.x,m.z,1,1);if(!A.h&&Math.hypot(D.x-m.x,D.z-m.z)<m.r+.9&&D.y<.9){A.h=1;bHurt(m,1)}}return t>N*C+.25}
const WPAD=[];function webPad(x,z){let q=WPAD.find(o=>!o.on);if(!q){q={m:new THREE.Mesh(waveG0,new THREE.MeshBasicMaterial({map:webT,transparent:true,depthWrite:false,fog:false}))};q.m.renderOrder=3;SC.add(q.m);WPAD.push(q)}q.on=1;q.t=0;q.x=x;q.z=z;q.m.visible=true;q.m.position.set(x,.06,z);q.m.rotation.y=Math.random()*6}
function padStep(dt){for(const q of WPAD)if(q.on){q.t+=dt;if(q.t>5.5){q.on=0;q.m.visible=false;continue}const s=4.4*Math.min(1,q.t*7);q.m.scale.set(s,1,s);q.m.material.opacity=q.t>4.7?(5.5-q.t)/.8:1;if(inR(q.x,q.z,2.0))P.web=Math.max(P.web||0,.25)}}
function bossClear(){telClear();for(const q of WPAD){q.on=0;q.m.visible=false}}
/* ---------- 차례 공격: 가까운 몇 마리만 덤비고 나머지는 둘레를 돌며 기다림 ---------- */
let turnT=0;const turnN=()=>run.stage>12?4:run.stage>4?3:2;
function turns(dt){turnT-=dt;if(turnT>0)return;turnT=.3;const L=RPG.M.filter(m=>!m.boss&&m.st!=='die'&&m.st!=='in'&&!m.sleep).sort((a,b)=>Math.hypot(a.x-D.x,a.z-D.z)-(a.far?0:.9)-Math.hypot(b.x-D.x,b.z-D.z)+(b.far?0:.9)),n=turnN()+(run.boss&&run.boss.st!=='die'&&run.boss.hp>0?0:1);L.forEach((m,i)=>{m.far=i>=n&&!m.sh&&!(m.K.shot&&m.K.shot.root)?1:0;m.fi=i})}
// 기다리는 적: 3 안팎 거리에서 화면 위쪽(카메라 반대쪽)으로 돌아감
function circle(m,d,a,sp,dt){const R=3.3+(m.fi%3)*.45+m.r,b=a+Math.PI,up=angd(b-(cam.yaw+Math.PI)),s=Math.abs(up)>1.5?-Math.sign(up):(m.ph*10%2>1||m.fi%2?1:-1)*.55,k=cl((d-R)/1.2,-1,1);m.vx+=(Math.sin(a)*k*1.0+Math.cos(b)*s*.7)*sp*dt*9;m.vz+=(Math.cos(a)*k*1.0-Math.sin(b)*s*.7)*sp*dt*9;return .8}
/* ========== 27. 액션 사운드: 겹겹이 쌓은 타격음, 울림, 전투 음악 ========== */
// 소리 길: 효과음(살짝 찌그러뜨려 단단하게 + 울림) 과 음악(큰 타격 때 잠깐 작아짐)
const VOL=(()=>{const v=store.get('vol',null)||{},n=x=>Number.isFinite(x)?cl(x):1;return{fx:n(v.fx),mu:n(v.mu)}})();
const setVol=(k,v)=>{VOL[k]=v;store.set('vol',VOL);if(AB&&AC){AB.vf.gain.value=VOL.fx;AB.mu.gain.cancelScheduledValues(0);AB.mu.gain.value=.62*VOL.mu}};
for(const k of['fx','mu']){const e=$('v_'+k);e.value=Math.round(VOL[k]*100);e.oninput=()=>{audio();setVol(k,e.value/100)};if(k==='fx')e.onchange=()=>sfx('hit')}
// 일시정지·나가기: 길게 남은 소리를 짧게 줄이고 새 길로 갈아 끼움
function cutS(){if(!AB||!AC||AB.ac!==AC)return;const t=AC.currentTime;for(const g of[AB.vf,AB.mu]){g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,.018)}AB=null}
let AB=null,IR=null;function bus(){if(AB&&AB.ac===AC)return AB;const g=v=>{const q=AC.createGain();q.gain.value=v;return q},fx=g(1),vf=g(VOL.fx),sh=AC.createWaveShaper(),lo=AC.createBiquadFilter(),hi=AC.createBiquadFilter(),cv=AC.createConvolver(),wet=g(.9),snd=g(1),mu=g(.62*VOL.mu),cu=new Float32Array(1025);
  for(let i=0;i<1025;i++){const x=i/512-1;cu[i]=Math.tanh(x*2.3)/Math.tanh(2.3)}sh.curve=cu;sh.oversample='2x';lo.type='lowshelf';lo.frequency.value=110;lo.gain.value=1.5;hi.type='highshelf';hi.frequency.value=2600;hi.gain.value=5;
  if(!IR||IR.sampleRate!==AC.sampleRate){const n=Math.floor(AC.sampleRate*1.5),ir=AC.createBuffer(2,n,AC.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let p=0;for(let i=0;i<n;i++){const t=i/AC.sampleRate,w=Math.random()*2-1;p+=(w-p)*(.55-.38*t/1.5);d[i]=p*Math.exp(-t*4.6)*(t<.012?t/.012:1)}}IR=ir}cv.buffer=IR;
  fx.connect(sh);sh.connect(lo);lo.connect(hi);hi.connect(vf);vf.connect(OUT);snd.connect(cv);cv.connect(wet);wet.connect(vf);mu.connect(OUT);return AB={ac:AC,fx,snd,mu,wet,vf}}
const rv=(a,b)=>a+Math.random()*(b-a),out=(g,w)=>{const b=bus();g.connect(b.fx);if(w>0){const s=AC.createGain();s.gain.value=w;g.connect(s);s.connect(b.snd)}};
// O: 음, N: 바람·파열 소리
function O(t,w,f,f2,v,a,d,wet=0,o={}){const q=AC.createOscillator(),g=AC.createGain();q.type=w;q.frequency.setValueAtTime(f,t);if(f2)q.frequency.exponentialRampToValueAtTime(Math.max(1,f2),t+(o.sw||a+d));if(o.det)q.detune.value=o.det;env(g,t,a,v,d);let e=q;if(o.lp||o.hp||o.bp){const b=AC.createBiquadFilter();b.type=o.lp?'lowpass':o.hp?'highpass':'bandpass';b.frequency.setValueAtTime(o.lp||o.hp||o.bp,t);if(o.lp2)b.frequency.exponentialRampToValueAtTime(o.lp2,t+a+d);b.Q.value=o.q||.8;q.connect(b);e=b}if(o.fm){const m=AC.createOscillator(),k=AC.createGain();m.frequency.value=f*o.fm;k.gain.setValueAtTime(f*(o.ix||2),t);k.gain.exponentialRampToValueAtTime(1,t+a+d);m.connect(k);k.connect(q.frequency);m.start(t);m.stop(t+a+d+.05)}e.connect(g);o.bus?g.connect(o.bus):out(g,wet);q.start(t);q.stop(t+a+d+.06)}
function N(t,ty,f,f2,q,v,a,d,wet=0,o={}){const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();s.buffer=NOISE;s.loop=true;b.type=ty;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+a+d);b.Q.value=q;env(g,t,a,o.bus?v:v*1.9,d);s.connect(b);b.connect(g);o.bus?g.connect(o.bus):out(g,wet);s.start(t,Math.random()*.7);s.stop(t+a+d+.05)}
const kick=(t,v,f=190,f2=44,d=.18,wet=0)=>{O(t,'sine',f,f2,v,.0015,d,wet,{sw:d*.45});O(t,'triangle',f*2.6,f*1.1,v*.55,.001,Math.min(.09,d*.5),wet);N(t,'bandpass',f*5,f*2,.9,v*.34,.001,Math.min(.06,d*.35),wet);N(t,'highpass',2800,0,.7,v*.34,.001,.014)},
  metal=(t,v,f,d,wet=.12)=>[1,1.483,2.09,2.77,3.61,4.53].forEach((k,i)=>O(t,i%2?'square':'triangle',f*k*rv(.995,1.005),0,v*[1,.55,.5,.34,.24,.16][i],.001,d*(1-i*.12),wet,{hp:700})),
  wood=(t,v,f)=>{O(t,'triangle',f,f*.62,v,.001,.055,.05);O(t,'sine',f*2.3,f*1.7,v*.5,.001,.03);N(t,'bandpass',f*3,0,3,v*.6,.001,.022)},
  rubble=(t,n,v)=>{for(let i=0;i<n;i++)N(t+.05+Math.random()*.5,'bandpass',rv(400,2600),0,4,v*rv(.3,1),.002,.03,.1)},
  duck=(k,l)=>{const g=bus().mu.gain,t=AC.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(.62*VOL.mu*(1-k),t,.012);g.setTargetAtTime(.62*VOL.mu,t+l,.14)},
  WT=()=>{const m=S.eq.w&&S.eq.w.m;return['sword','great','axe','spear','royal','dagger','kunai','claw','sickle','shuri'].includes(m)?'b':m==='hammer'?'h':'w'},rise=()=>2**(Math.min(12,(P.chain||0)/6)/12);
const SLAST={};                                            // 같은 소리가 한꺼번에 몰리면 걸러서 뭉개지지 않게
const gate=(k,d)=>{const t=AC.currentTime;if(SLAST[k]!=null&&t>=SLAST[k]&&t-SLAST[k]<d)return true;SLAST[k]=t};
Object.assign(SFX,{
  swing(n){const t=AC.currentTime,h=n===3,w=WT(),p=rv(.92,1.1);N(t,'bandpass',(h?900:2100)*p,(h?3600:6200)*p,1.1,h?.26:.14,h?.05:.025,h?.09:.05);N(t+(h?.05:.025),'bandpass',(h?3000:5200)*p,(h?300:700)*p,.9,h?.36:.17,.008,h?.22:.12,h?.12:.04);
    if(w==='b')metal(t+.02,h?.030:.018,rv(2300,2700),h?.28:.14,.1);if(h)O(t,'sine',150,55,.30,.03,.2);if(w==='h')O(t,'sine',120,60,.24,.03,.16);if(h&&Math.random()<.6)SFX.bark(1,1.12,.42)},
  hit(){if(gate('hit',.03))return;const t=AC.currentTime,w=WT(),p=rv(.9,1.12);kick(t,.62,w==='h'?170:225*p,w==='h'?40:62,w==='h'?.17:.11);N(t,'lowpass',7600*p,800,.9,1.05,.001,.075,.08);N(t,'bandpass',2300*p,900,1.3,.95,.001,.06,.06);N(t+.004,'highpass',4200,0,.7,.34,.001,.03,.08);
    if(w==='b'){N(t+.006,'bandpass',6200,2600,1.2,.42,.001,.07,.12);metal(t,.060,rv(1500,1900),.14,.12)}else if(w==='h')N(t,'lowpass',500,90,.8,.55,.002,.14,.12);else wood(t,.30,rv(420,560))},
  tick2(){if(gate('tick',.03))return;const t=AC.currentTime,k=rise();kick(t,.34,300,120,.05);O(t,'square',620*k,480*k,.20,.001,.045,.05,{lp:3200});N(t,'bandpass',3000,0,1.4,.42,.001,.028)},
  crit(){if(gate('crit',.045))return;const t=AC.currentTime,w=WT();duck(.35,.10);kick(t,1.0,300,36,.30,.1);N(t,'lowpass',9500,500,.8,.95,.001,.17,.25);N(t,'bandpass',1900,600,1,.60,.001,.11,.15);N(t+.010,'highpass',3600,0,.7,.55,.001,.10,.28);O(t,'sawtooth',420,70,.24,.001,.13,.15,{lp:2600});metal(t,w==='w'?.06:.11,rv(1150,1350),.42,.3);O(t+.03,'sine',58,34,.55,.004,.26)},
  slam(){if(gate('slam',.05))return;const t=AC.currentTime;duck(.3,.12);kick(t,.95,180,34,.30,.12);N(t,'lowpass',4200,180,.8,.80,.002,.26,.28);rubble(t,4,.16)},
  boom(){if(gate('boom',.08))return;const t=AC.currentTime;duck(.6,.35);kick(t,1.0,210,26,.62,.15);O(t,'sine',74,24,.75,.01,.85);N(t,'lowpass',5200,90,.7,.95,.002,.75,.45);N(t+.02,'bandpass',900,180,1,.42,.004,.4,.3);O(t,'sawtooth',130,32,.26,.002,.34,.2,{lp:900});rubble(t,11,.24)},
  pop(){const t=AC.currentTime;kick(t,.66,330,58,.14);N(t,'lowpass',7000,700,.9,.66,.001,.13,.2);O(t+.02,'triangle',420,1500,.34,.004,.10,.15);O(t+.09,'triangle',1320*rise(),1760*rise(),.13,.002,.16,.25)},
  splat(){const t=AC.currentTime;kick(t,.46,240,60,.12);N(t,'lowpass',3600,320,1.2,.72,.003,.18,.08);for(let i=0;i<6;i++)O(t+.03+i*.032,'sine',rv(240,520),rv(700,1300),.10,.003,.05)},
  hurt(){const t=AC.currentTime;duck(.4,.15);kick(t,.7,190,70,.13);N(t,'lowpass',5200,500,.9,1.0,.001,.12);SFX.bark(1,1.7,.6)},
  parry(){const t=AC.currentTime;duck(.75,.45);kick(t,.9,260,48,.22);metal(t,.26,1480,1.10,.6);metal(t+.018,.17,2330,.85,.5);N(t,'highpass',5600,0,.7,.55,.001,.09,.3);O(t+.02,'sine',96,38,.60,.01,.55);for(let i=0;i<5;i++)O(t+.05+i*.045,'triangle',2637*[1,1.26,1.5,1.89,2][i],0,.055,.002,.2,.5)},
  block(){const t=AC.currentTime;duck(.3,.1);kick(t,.72,170,58,.14);metal(t,.15,700,.26,.2);N(t,'bandpass',2100,700,1,.95,.001,.10,.12)},
  cue(){const t=AC.currentTime;O(t,'square',1760,0,.10,.002,.05,.1,{lp:5000});O(t+.045,'square',2637,0,.14,.002,.12,.25,{lp:6000})},
  crack(){const t=AC.currentTime;duck(.4,.2);kick(t,.8,260,40,.24);N(t,'highpass',2600,900,.9,.50,.001,.22,.35);for(let i=0;i<8;i++)O(t+i*.018+Math.random()*.02,'triangle',rv(1900,5200),0,.07,.001,rv(.05,.2),.4);O(t,'sawtooth',340,60,.20,.001,.2,.1,{lp:1800})},
  fire(){const t=AC.currentTime;kick(t,.5,160,46,.2);N(t,'bandpass',420,1900,.8,.50,.03,.12,.15);N(t+.05,'lowpass',2600,260,.8,.52,.02,.42,.2);O(t,'sawtooth',90,55,.20,.02,.35,0,{lp:500})},
  whirl(){const t=AC.currentTime;for(let i=0;i<6;i++){N(t+i*.155,'bandpass',900+i*120,4200+i*300,1,.34,.05,.05);N(t+.06+i*.155,'bandpass',3600,500,.9,.36,.01,.11,.1)}O(t,'sawtooth',60,130,.20,.2,.8,.05,{lp:420})},
  dash(){const t=AC.currentTime;kick(t,.8,200,40,.22);N(t,'bandpass',380,5200,.8,.62,.05,.10,.1);N(t+.10,'lowpass',5200,240,.7,.56,.01,.34,.25);SFX.bark(1,.92,.5)},
  howl(){const t=AC.currentTime;duck(.6,.6);const g=AC.createGain(),b=AC.createBiquadFilter(),b2=AC.createBiquadFilter();b.type=b2.type='bandpass';b.Q.value=2.4;b2.Q.value=4;b.frequency.setValueAtTime(600,t);b.frequency.linearRampToValueAtTime(1150,t+.3);b.frequency.linearRampToValueAtTime(700,t+.95);b2.frequency.value=2500;for(const[k,d]of[[1,0],[1,11],[.5,-6]]){const q=AC.createOscillator(),v=AC.createOscillator(),vg=AC.createGain();q.type='sawtooth';q.detune.value=d;q.frequency.setValueAtTime(250*k,t);q.frequency.exponentialRampToValueAtTime(590*k,t+.24);q.frequency.setValueAtTime(590*k,t+.5);q.frequency.exponentialRampToValueAtTime(300*k,t+1.05);v.frequency.value=6.5;vg.gain.value=13*k;v.connect(vg);vg.connect(q.frequency);q.connect(b);q.connect(b2);q.start(t);v.start(t);q.stop(t+1.1);v.stop(t+1.1)}b.connect(g);b2.connect(g);env(g,t,.05,.95,.98);out(g,.5);kick(t+.12,.9,130,30,.5,.2);N(t+.12,'lowpass',1800,120,.8,.5,.02,.7,.4)},
  rain(){const t=AC.currentTime;SFX.bark(1,.95,.7);for(let i=0;i<5;i++)O(t+.25+i*.11,'sine',rv(1700,2500),420,.10,.03,.34,.25);N(t+.2,'bandpass',3200,600,1.2,.24,.2,.6,.3)},
  throw(){const t=AC.currentTime;N(t,'bandpass',600,4200,1,.44,.05,.14,.1);O(t,'sine',240,620,.20,.02,.13)},
  boing(n=1){const t=AC.currentTime,k=2**(n*2/12);kick(t,.72,230,60,.13);O(t,'sine',210*k,620*k,.42,.004,.19,.12,{fm:.5,ix:.7});N(t,'lowpass',4200,600,.9,.95,.001,.07)},
  zap(){if(gate('zap',.04))return;const t=AC.currentTime;duck(.4,.15);N(t,'highpass',3000,1200,.8,.66,.001,.09,.3);for(let i=0;i<7;i++)N(t+i*.014,'bandpass',rv(1800,7000),0,5,.34,.001,.012,.2);O(t,'sawtooth',1900,70,.24,.001,.13,.2,{fm:.37,ix:3,lp:5200});kick(t+.03,.95,160,30,.42,.2);N(t+.05,'lowpass',900,70,.8,.66,.01,.60,.5)},
  freeze(){const t=AC.currentTime;duck(.4,.3);N(t,'bandpass',6800,1200,1,.42,.05,.72,.4);kick(t,.62,140,40,.3);[2093,2637,3136,3951,4699,5274].forEach((f,i)=>O(t+.03+i*.05,'triangle',f*rv(.99,1.01),0,.095,.001,.42,.6));for(let i=0;i<9;i++)N(t+.1+i*.045,'bandpass',rv(3500,8000),0,7,.20,.001,.02,.4)},
  wind(){const t=AC.currentTime;for(let i=0;i<7;i++)N(t+i*.44,'bandpass',rv(260,420),rv(900,1500),1.7,.44,.22,.34,.3);N(t,'lowpass',260,420,.8,.50,.4,2.9,.1)},
  dig(){const t=AC.currentTime;for(let i=0;i<7;i++){kick(t+i*.075,.42,120-i*6,46,.06);N(t+i*.075,'bandpass',2400-i*150,700,.9,.95,.003,.06)}O(t+.2,'sine',46,60,.5,.1,.55)},
  fart(){const t=AC.currentTime;O(t,'sawtooth',128,84,.42,.01,.20,.1,{lp:760,fm:.19,ix:.5});O(t+.17,'sawtooth',98,54,.44,.01,.42,.15,{lp:620,fm:.15,ix:.6});N(t+.1,'lowpass',620,140,1.2,.34,.03,.5,.15);kick(t,.5,110,48,.14)},
  heal(){const t=AC.currentTime;[523,659,784,1047,1319,1568].forEach((f,i)=>{O(t+i*.055,'triangle',f,0,.17,.006,.42,.5);O(t+i*.055,'sine',f*2,0,.05,.006,.3,.5)});N(t,'highpass',6500,0,.7,.07,.2,.5,.5);SFX.bark(0,1.2,.4)},
  level(){const t=AC.currentTime;duck(.7,1.1);[[0,[392,523,659]],[.12,[392,523,659]],[.24,[440,587,740]],[.40,[523,659,784,1047]]].forEach(([d,L],i)=>L.forEach(f=>{for(const e of[-7,7])O(t+d,'sawtooth',f,0,i===3?.10:.085,.008,i===3?.85:.10,.35,{lp:3800,lp2:900,det:e})}));kick(t,.7);kick(t+.4,1.0,200,34,.4,.2);N(t+.4,'highpass',5200,0,.7,.34,.002,.9,.4);[1568,2093,2637,3136].forEach((f,i)=>O(t+.45+i*.06,'triangle',f,0,.08,.002,.4,.6))},
  rare(){const t=AC.currentTime;[523,784,1047,1319,1568,2093].forEach((f,i)=>{O(t+i*.06,'triangle',f,0,.19,.003,.42,.45);O(t+i*.06,'square',f,0,.03,.003,.2,.3,{lp:3000})});N(t+.3,'highpass',7000,0,.7,.13,.02,.6,.5)},
  lose(){const t=AC.currentTime;duck(.9,2);kick(t,1,120,26,.8,.3);[[0,[220,262,330]],[.42,[208,247,330]],[.84,[165,208,247]]].forEach(([d,L])=>L.forEach(f=>O(t+d,'sawtooth',f,0,.10,.03,.75,.5,{lp:1300,lp2:300})))},
  end(){const t=AC.currentTime;duck(.8,1.4);[[0,[523,659,784]],[.14,[523,659,784]],[.28,[587,740,880]],[.50,[659,784,1047,1319]]].forEach(([d,L],i)=>L.forEach(f=>O(t+d,'sawtooth',f,0,.085,.008,i===3?1.1:.12,.4,{lp:4200,lp2:900})));kick(t+.5,1,200,32,.45,.25);N(t+.5,'highpass',5000,0,.7,.32,.002,1,.45)},
  jump(){const t=AC.currentTime;N(t,'bandpass',500,2900,1,.24,.03,.15);O(t,'sine',210,520,.16,.01,.12)},
  coin(){const t=AC.currentTime,k=rv(.97,1.04);O(t,'square',1319*k,0,.11,.001,.05,.15,{lp:6000});O(t+.05,'square',1976*k,0,.13,.001,.20,.3,{lp:7000})},
  item(){const t=AC.currentTime;[784,1047,1319].forEach((f,i)=>O(t+i*.05,'triangle',f,0,.24,.002,.2,.35))},
  equip(){const t=AC.currentTime;metal(t,.10,900,.22,.2);N(t,'bandpass',2600,0,1.5,.4,.003,.07);O(t+.06,'triangle',784,0,.22,.003,.18,.3)},
  drink(){const t=AC.currentTime;for(let i=0;i<4;i++){O(t+i*.09,'sine',280+i*60,520+i*90,.30,.01,.06);N(t+i*.09,'lowpass',900,0,2,.14,.01,.04)}O(t+.42,'triangle',1047,1568,.20,.005,.25,.4)},
  roar(){const t=AC.currentTime;duck(.7,.9);for(const[f,d]of[[74,0],[77,9],[111,-5]])O(t,'sawtooth',f*1.5,f*.7,.34,.12,1.0,.35,{lp:900,lp2:260,fm:.27,ix:1.1,det:d});N(t,'bandpass',520,180,1.1,.60,.10,.95,.45);kick(t,1,120,26,.7,.25);kick(t+.34,.8,110,26,.5,.2)},
  ultUp(){const t=AC.currentTime;duck(.55,2.2);for(const f of[110,165,220,330])for(const e of[-9,9])O(t,'sawtooth',f*.5,f*1.5,.060,.5,.62,.35,{lp:400,lp2:5200,det:e});N(t,'bandpass',260,6400,1,.48,.85,.24,.35);for(let i=0;i<12;i++)kick(t+i*.088*(1-i*.012),.22+.035*i,150+i*9,60,.06);SFX.bark(0,.8,.6)},
  ultGo(){const t=AC.currentTime;kick(t,1,260,34,.34,.2);N(t,'bandpass',500,7600,.8,.85,.03,.34,.4);N(t+.05,'lowpass',4200,200,.8,.62,.01,.5,.4);SFX.bark(1,1.05,.9)},
  ultDn(){const t=AC.currentTime;O(t,'sine',1500,150,.24,.05,.72,.3);O(t,'sawtooth',300,48,.20,.05,.72,.2,{lp:1400});N(t,'bandpass',5200,260,1,.55,.45,.28,.35);O(t,'sine',42,66,.60,.5,.22)},
  ultHit(){const t=AC.currentTime;duck(.95,1.1);kick(t,1.3,300,22,1.05,.3);O(t,'sine',62,20,1.0,.006,1.5);N(t,'lowpass',9000,70,.7,1.25,.001,1.25,.75);N(t,'highpass',3000,0,.7,.5,.001,.16,.5);for(const f of[55,82.4,110,164.8])for(const e of[-8,8])O(t+.01,'sawtooth',f,f*.94,.11,.01,1.3,.5,{lp:1900,lp2:180,det:e});metal(t,.05,520,.9,.6);rubble(t,26,.36)},
  ultTap(){const t=AC.currentTime,i=(D.act&&D.act.hit||4)-4,k=2**(i/12);kick(t,.95,230*k,46,.15,.1);N(t,'lowpass',6800,500,.8,1.0,.001,.10,.18);O(t,'triangle',523*k,784*k,.16,.002,.10,.3)}
});
/* ---------- 전투 음악: 152박, 드럼과 베이스와 멜로디를 상황에 따라 겹침 ---------- */
const BGM={ch:[[57,60,64],[53,57,60],[55,59,62],[52,56,59]],
  ld:['69..76..74.72.74.76...','77..76..72.69.72.74...','74..79..77.76.74.71...','76...80...83...76.74..'],
  l2:['81..79.76..74.76.','77..76.74..72.74.','79..77.76..74.71.','76..80.83..88.83.'],
  bs:['69.72.76.81.76.72.69.72.','65.69.72.77.72.69.65.69.','67.71.74.79.74.71.67.71.','64.68.71.76.80.83.80.76.']};
const ldP=s=>{const o=[];for(let i=0;i<s.length;){if(s[i]==='.'){o.push(0);i++}else{o.push(+s.slice(i,i+2));i+=2}}while(o.length<16)o.push(0);return o.slice(0,16)},LD=BGM.ld.map(ldP),L2=BGM.l2.map(ldP),LB=BGM.bs.map(s=>ldP(s)),AR=BGM.ch.map(c=>Array.from({length:16},(_,i)=>c[[0,1,2,1,2,0,1,2][i%8]]+(i%8>4?12:0)+12));
function musStep(t,n,q){const M={bus:bus().mu},bt=run.phase==='fight'&&run.boss&&!$('boss').hidden&&run.boss.st!=='die',fight=run.phase==='fight'&&RPG.M.length>0,b=Math.floor(n/16)%4,s=n%16,cy=Math.floor(n/64),c=BGM.ch[b],tr=[0,-2,-4,-3][run.theme]+(bt?1:0),hot=fight&&(P.chain>=20||bt),f=x=>mf(x+tr);
  // 드럼
  const K=bt?'x..xx.x.x..xx.xx':'x...x..xx...x.x.';if(K[s]==='x'&&(fight||s%8===0)){O(t,'sine',165,42,.50,.002,.15,0,{...M,sw:.06});O(t,'triangle',330,110,.22,.001,.05,0,M);N(t,'highpass',3000,0,.7,.10,.001,.01,0,M)}
  if((s===4||s===12)&&fight){N(t,'bandpass',2100,1300,.7,.62,.001,.13,0,M);N(t,'highpass',5000,0,.7,.30,.001,.10,0,M);O(t,'triangle',230,150,.24,.001,.08,0,M)}if(fight&&s===15&&b%2)N(t,'bandpass',1900,0,.7,.20,.001,.05,0,M);
  if(fight||s%4===2)N(t,'highpass',8200,0,.8,s%4===2?.15:s%2?.06:.09,.001,s%4===2?.07:.025,0,M);if(n%64===0&&fight)N(t,'highpass',4200,0,.6,.24,.002,1.1,0,M);
  if(b===3&&s>=12&&fight&&cy%2)O(t,'sine',[260,220,180,140][s-12],80,.36,.002,.10,0,M);
  // 베이스: 말 달리는 리듬
  if('x.xxx.xxx.xxx.xx'[s]==='x'&&(fight||s%4===0)){const o=s%8===6?12:0;O(t,'sawtooth',f(c[0]-24+o),0,.20,.003,q*.95,0,{...M,lp:hot?2200:1300,lp2:320,q:2.5});O(t,'sine',f(c[0]-24),0,.12,.003,q*.9,0,M)}
  // 화음 찌르기
  if((s===0||s===6||s===10)&&fight)for(const x of c)for(const e of bt?[-8,8]:[6])O(t,'sawtooth',f(x+12),0,bt?.072:.066,.004,s?.14:.26,0,{...M,lp:2600,lp2:700,det:e});
  // 잔물결
  if(hot||!fight)O(t,'square',f(AR[b][s]+(hot?0:-12)),0,hot?.042:.044,.002,q*1.8,0,{...M,lp:3200});
  // 멜로디: 네 마디 쉬고 네 마디 노래
  if(fight&&(cy%2===1||bt)){const Q=bt?(cy%2?LD:LB):cy%4===3?L2:LD,x=Q[b][s];if(x){let l=1;while(s+l<16&&!Q[b][s+l])l++;for(const[w,e,v]of[[['square','square','triangle','sawtooth'][run.theme],-5,run.theme===2?.20:.105],['sawtooth',6,.085]])O(t,w,f(x+(bt&&cy%4===3?12:0)),0,v,.012,q*Math.min(l,6)*1.15,0,{...M,lp:3600,lp2:1400,det:e})}}}
let musB=false;
function music(on){clearInterval(musT);musT=null;if(!on)return;musN=0;musAt=0;musT=setInterval(()=>{if(!AC||AC.state!=='running'||muted||paused||document.hidden){musAt=0;return}if(!musAt||musAt<AC.currentTime)musAt=AC.currentTime+.05;const bn=run.phase==='fight'&&run.boss&&!$('boss').hidden;if(bn&&!musB)musN=Math.ceil(musN/16)*16;musB=bn;const q=60/(bn?164:150)/4;while(musAt<AC.currentTime+.25){try{musStep(musAt,musN,q)}catch(e){}musAt+=q;musN++}},80)}
/* ========== 27. 몬스터 친구, 이름 붙은 정예, 전설 연출, 옷장 ========== */
function frN(){return 2}
const isFr=t=>!!S.fr[t]&&S.fr[t].h>=frN(t),MONK=Object.keys(MON),pIx=i=>`style="--x:${i%7};--y:${Math.floor(i/7)}"`;
// 친구마다 돕는 방법. 피해는 바오가 내고, 친구는 거들기만 함
const PALD={slime:'바오가 맞으면 폭신하게 받아서 덜 아프게 해요 (12초마다)',mush:'다음 무리가 올 때 체력을 5% 채워 줘요',bee:'평타 마지막에 적을 콕 찔러 잠깐 멈춰요 (12초마다)',bat:'콤보가 3초 대신 5초 동안 이어져요',treant:'막기를 누르면 뿌리로 둘레 적을 붙잡아요 (12초마다)',spider:'스킬을 쓰면 거미줄로 적을 느리게 해요 (12초마다)',ghost:'쓰러질 뻔한 순간을 한 판에 한 번 막아 줘요',skel:'반격이 25% 더 아파요',mimic:'멀리 떨어진 금화와 장비를 끌어와요',golem:'막기 힘이 25% 덜 줄어요',imp:'필살기가 10% 빨리 차요',sala:'평타 마지막에 둘레 적에게 불을 붙여요 (12초마다)',dragon:'필살기가 10% 더 세져요'};
const PAL={m:null,t:null,cd:0,hop:0};let BF=null;
function palOn(t){return rpgOn&&!!PAL.m&&PAL.t===t}
function palHop(w){PAL.hop=.45;if(PAL.m){num(PAL.m.x,1.7,PAL.m.z,w,'#ffc2dc');for(let i=0;i<4;i++)spawn('star',PAL.m.x+rr(.4),.8,PAL.m.z+rr(.4),rr(1.5),1.8,rr(1.5),.45,.26)}}
function palUse(t,c,w){if(!palOn(t)||PAL.cd>0)return false;PAL.cd=c;palHop(w);return true}
function palSay(t,w){if(palOn(t)&&T0>(PAL.sy||0)){PAL.sy=T0+6;palHop(w)}}
function palFin(m){if(palUse('bee',12,'콕!')){if(!m.boss)m.stun=Math.max(m.stun,1);else m.cd+=.5;burstFx(m.x,1,m.z,1.6)}
  if(palUse('sala',12,'앗 뜨거!'))for(const q of foes(D.x,D.z,4)){q.burn=Math.max(q.burn,2.4);for(let i=0;i<4;i++)skEmit('flame',{x:q.x+rr(.5),y:.3+Math.random(),z:q.z+rr(.5),vy:1.5,l:.5,s0:1,s1:.3,c:pick(['#ffdf7a','#ff9a3a','#ff5a1e'])})}}
function palCast(){if(!palOn('spider')||PAL.cd>0)return;const L=foes(D.x,D.z,6);if(!L.length)return;palUse('spider',12,'거미줄!');ringFx(D.x,D.z,6,'#efeaff',.45);for(const q of L)q.slow=Math.max(q.slow,3)}
function palGuard(){if(!palOn('treant')||PAL.cd>0)return;const L=foes(D.x,D.z,4.5);if(!L.length)return;palUse('treant',12,'꽉!');for(const q of L.slice(0,5)){rootFx(q.x,q.z);if(!q.boss)q.stun=Math.max(q.stun,1)}sfx('crack')}
function palMake(t,c,k){const K=MON[t],o=K.mk(K.c[c],c===3),s=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.4),new THREE.MeshBasicMaterial({map:shadowT,transparent:true,depthWrite:false}));o.g.traverse(q=>{if(q.isMesh)q.castShadow=false});s.rotation.x=-Math.PI/2;s.position.y=.03;s.scale.setScalar(K.r*1.1);o.g.add(s);o.g.scale.setScalar(k);SC.add(o.g);
  return{...o,t,K,k,boss:null,x:0,z:0,yaw:0,st:'go',tm:0,wind:0,str:0,mv:0,stun:0,slow:0,burn:0,sleep:0,hp:1,mh:1,ph:Math.random()*9,pop:0}}
function palFree(m){SC.remove(m.g);m.g.traverse(q=>{if(q.isMesh||q.isSprite){if(q.isMesh&&!q.geometry.userData.keep&&!q.userData.keep)q.geometry.dispose();q.material.dispose()}})}
const palOff=()=>{if(PAL.m)palFree(PAL.m);PAL.m=null;PAL.t=null};
function palClear(){palOff();PAL.cd=0;PAL.hop=0;if(BF){palFree(BF.m);BF=null;WPN.visible=D.armed}run.pw=0;MEET.length=0;run.el=null;ELA.visible=false;for(const b of BUB)b.visible=false;$('elN').hidden=$('meN').hidden=true}
function palSet(t){if(t&&!isFr(t))return;S.pal=t||null;PAL.cd=0;save()}
const palGy=(x,z)=>rpgOn?0:-waterDep(x,z);
function palPose(m,dt,y){m.ph+=dt;m.pop=Math.min(1,m.pop+dt*3);const s=m.pop;m.g.scale.setScalar(m.k*Math.max(.01,s*(1.7-.7*s)));m.g.position.set(m.x,y,m.z);m.g.rotation.y=m.yaw;m.an(m.ph,m,dt)}
function palStep(dt){
  eliteStep(dt);meetStep(dt);if(BF)bfStep(dt);
  const on=S.pal&&state==='play'&&(rpgOn||mode==='free');if(!on){if(PAL.m)palOff();return}if(PAL.m&&PAL.t!==S.pal)palOff();
  if(!PAL.m){if(rpgOn&&(WARM.length||run.pw))return;const q=S.fr[S.pal];if(!q)return;let m;GB.dl=performance.now()+6;try{m=palMake(S.pal,q.c,MON[S.pal].heavy?.42:.54)}catch(e){if(e!==GB){GB.dl=1e15;throw e}}GB.dl=1e15;if(!m)return;PAL.m=m;PAL.t=S.pal;const p=PAL.at;PAL.at=null;m.x=p?p[0]:D.x-Math.sin(D.yaw)*1.6+.8;m.z=p?p[1]:D.z-Math.cos(D.yaw)*1.6;m.yaw=D.yaw;puff(m.x,m.z,3,.6)}
  const m=PAL.m;PAL.cd=Math.max(0,PAL.cd-dt);PAL.hop=Math.max(0,PAL.hop-dt);m.g.visible=!ultCine();
  const cy=rpgOn?cam.yaw:Math.atan2(CAM.position.x-D.x,CAM.position.z-D.z),sn=Math.sin(cy),cs=Math.cos(cy),sd=1.05+m.K.r*m.k,bk=rpgOn?1.15:.75,tx=D.x-cs*sd+sn*bk,tz=D.z+sn*sd+cs*bk;let dx=tx-m.x,dz=tz-m.z,d=Math.hypot(dx,dz);
  if(d>11){m.x=tx;m.z=tz;puff(tx,tz,3,.6);d=dx=dz=0}
  const v=d>.35?Math.min(13,(d-.25)*4.5):0;if(v){m.x+=dx/d*v*dt;m.z+=dz/d*v*dt}m.mv+=((v>.4?1:0)-m.mv)*damp(9,dt);PAL.id=v>.8||RPG.M.length?0:(PAL.id||0)+dt;
  m.yaw+=angd((v>.8?Math.atan2(dx,dz):PAL.id>2?Math.atan2(CAM.position.x-m.x,CAM.position.z-m.z):Math.atan2(D.x-m.x,D.z-m.z))-m.yaw)*damp(7,dt);const h=PAL.hop>0?Math.sin(PAL.hop/.45*Math.PI):0;m.str=h*.8;palPose(m,dt,palGy(m.x,m.z)+h*.55)}
/* ---------- 클리어 뒤: 몬스터가 다가와 킁킁 인사 ---------- */
const mixOf=s=>{const t=THEME[Math.floor((s-1)/3)%4];return[...new Set(s>12&&t.park?[...t.m,'golem','imp','dragon']:t.m)]};
// 아직 친구가 아닌 종만, 하트가 있는 종 먼저. 다 친구면 null
function frPick(s){const L=mixOf(s).filter(t=>!isFr(t)),h=L.filter(t=>S.fr[t]);return L.length?pick(h.length?h:L):null}
function bfWho(){const t=run.elite?run.elite.t:Object.keys(S.fr).some(isFr)?frPick(run.stage):'slime';return t&&!isFr(t)?t:null}
function bfStart(w){const t=bfWho(),end=()=>{if(run.phase==='clear')result(true)};if(!t){later(w,end);return}
  const first=!Object.keys(S.fr).some(isFr),c=run.theme,q=S.fr[t]=S.fr[t]||{h:0,c},k0=q.h;q.h=first?2:Math.min(2,q.h+(run.rk==='S'?2:1));const nw=isFr(t),pal=nw&&!S.pal;run.fr={t,h:q.h,nw};if(nw)run.nf=1;if(pal){S.pal=t;run.pw=1}save();
  later(w>2?1.9:.75,()=>{if(run.phase!=='clear')return;const m=palMake(t,c,MON[t].heavy?.5:.68),s=D.x>0?-1:1,R=D.arena-1;m.x=cl(D.x+s*4.2,-R,R);m.z=cl(D.z+.7,-R,R);const q=Math.hypot(m.x,m.z);if(q>R){m.x*=R/q;m.z*=R/q}m.yaw=Math.atan2(D.x-m.x,D.z-m.z);puff(m.x,m.z,5,.9);sfx('pop');BF={m,who:t,c,k:k0,nw,pal,first,ph:0,pt:0,t:0,end}})}
function bfGive(){const b=BF;if(b.ok)return;b.ok=1;b.k=S.fr[b.who].h;
  if(b.nw){say('새 친구!',true);sfx('level');toast(`${josa(MON[b.who].n,'이','가')} 친구가 됐어요`,'#ffc2dc')}else{sfx('heal');toast(`${josa(MON[b.who].n,'과','와')} 친해졌어요`,'#ffc2dc')}}
function bfStep(dt){const b=BF,m=b.m,dx=D.x-m.x,dz=D.z-m.z,d=Math.hypot(dx,dz)||1,near=1.25+m.K.r*m.k,a=Math.atan2(dx,dz);b.t+=dt;b.pt+=dt;
  if(run.phase!=='clear'){palFree(m);BF=null;run.pw=0;WPN.visible=D.armed;$('meN').hidden=true;return}
  WPN.visible=false;if(b.skip){bfGive();b.ph=3}
  if(!D.act&&D.v<1)D.yaw+=angd(a+Math.PI-D.yaw)*damp(6,dt);m.yaw+=angd(a-m.yaw)*damp(8,dt);let h=0;
  if(b.ph===0){const go=b.t>.45&&d>near;m.mv+=((go?1:0)-m.mv)*damp(9,dt);if(go){const v=Math.min(d-near+.1,3.4*dt);m.x+=dx/d*v;m.z+=dz/d*v}if(b.t>.5&&(d<=near+.08||b.t>2.3)){b.ph=1;b.pt=0;D.happy=3;sfx('sniff')}}
  else if(b.ph===1){m.mv*=1-damp(9,dt);if(!D.act)D.headX+=(.42+.10*Math.sin(b.pt*24)-D.headX)*damp(12,dt);h=Math.abs(Math.sin(b.pt*9))*.12;if(Math.random()<dt*9)spawn('heart',(D.x+m.x)/2+rr(.5),1.3+rr(.3),(D.z+m.z)/2+rr(.5),0,1.1,0,.9,.30);if(b.pt>.75){b.ph=2;b.pt=0;bfGive();for(let i=0;i<9;i++)spawn('heart',m.x+rr(.7),.6+Math.random(),m.z+rr(.7),rr(1),1.8+Math.random(),rr(1),1.1,.36)}}
  else if(b.ph===2){h=Math.abs(Math.sin(Math.min(b.pt,.9)/.3*Math.PI))*.55;if(b.pt>1.25)b.ph=3}
  palPose(m,dt,h);{const n=2,k=b.k;ntAt('meN',m,m.K.top*m.k+.55,`${MON[b.who].n}<small>${'♥'.repeat(k)}${'♡'.repeat(n-k)}</small>`)}
  if(b.ph===3){WPN.visible=D.armed;run.pw=0;$('meN').hidden=true;if(b.pal)PAL.at=[m.x,m.z];else puff(m.x,m.z,4,.8);palFree(m);BF=null;b.end()}}
/* ---------- 이름표 ---------- */
function ntAt(id,m,y,html,dy=-100){const e=$(id);va.set(m.x,y,m.z).project(CAM);if(va.z>1||Math.abs(va.x)>1.02||Math.abs(va.y)>1){e.hidden=true;return}if(e.dataset.h!==html){e.dataset.h=html;e.innerHTML=html;e.w_=0}e.hidden=false;if(!e.w_)e.w_=e.offsetWidth/2;const W=innerWidth;e.style.transform=`translate(${cl((va.x+1)/2*W,e.w_+6,W-e.w_-6)}px,${dy<0?Math.max((1-va.y)/2*innerHeight,innerHeight<480?104:146):(1-va.y)/2*innerHeight}px) translate(-50%,${dy}%)`}
const MEET=[];let meetT=0;
function meet(m){if(S.seen[m.t])return;S.seen[m.t]=1;if(m.et)m.nw=1;else MEET.push(m)}
function meetStep(dt){if(BF)return;const m=MEET[0];if(!m){if(!$('meN').hidden)$('meN').hidden=true;return}if(m.st==='die'||!RPG.M.includes(m)||ULT.on){if(m.st!=='die'||meetT>.5||ULT.on){MEET.shift();meetT=0;$('meN').hidden=true;return}}meetT+=dt;if(meetT>1.5){MEET.shift();meetT=0;$('meN').hidden=true;return}ntAt('meN',m,(m.K.top+.35)*m.k,`${m.K.n}<small>처음 만났어요</small>`)}
/* ---------- 이름 붙은 정예 ---------- */
const ETN={fast:['재빠른','재빠르고'],guard:['지켜 주는','지켜 주고'],boom:['펑 터지는','']},ETC={fast:'#7df5c4',guard:'#7cc4ff',boom:'#ff8a5a'},ETT={fast:'이름표 달린 몬스터는 세지만 좋은 걸 줘요',guard:'이름표 달린 몬스터부터 잡아요. 나머지를 지켜 줘요',boom:'쓰러뜨리면 펑 터져요. 빨간 원에서 나와요'};
function elitePlan(){const s=run.stage;if(s<4||run.bossS)return null;const A=Object.keys(ETN).sort(()=>Math.random()-.5).slice(0,s>12?2:1);return{w:Math.random()<.5?2:3,t:frPick(s)||pick(mixOf(s)),ab:Object.keys(ETN).filter(k=>A.includes(k))}}
const ELA=new THREE.Group();{const a=new THREE.Mesh(ringG,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.95,fog:false})),b=new THREE.Mesh(discG,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.26,fog:false}));a.position.y=.06;b.position.y=.05;ELA.add(a,b);ELA.visible=false;SC.add(ELA)}
const bubT=canvasTex(128,128,x=>{const g=x.createRadialGradient(64,64,30,64,64,62);g.addColorStop(0,'rgba(160,215,255,.05)');g.addColorStop(.72,'rgba(140,205,255,.24)');g.addColorStop(.93,'rgba(225,245,255,.95)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);x.fillStyle='rgba(255,255,255,.85)';x.beginPath();x.ellipse(40,36,12,6,-.7,0,7);x.fill()}),BUB=Array.from({length:8},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:bubT,transparent:true,depthWrite:false,fog:false}));s.visible=false;s.renderOrder=6;SC.add(s);return s});
function elGuard(m){const e=run.el;return!!e&&e!==m&&!m.boss&&e.st!=='die'&&e.hp>0&&e.et.includes('guard')}
function eliteIn(m){run.el=m;m.nm=m.et.map((k,i)=>ETN[k][i<m.et.length-1?1:0]).join(' ')+' '+m.K.n;const c=ETC[m.et[m.et.length-1]];for(const q of ELA.children)q.material.color.set(c);sfx('rare');ringFx(m.x,m.z,3.4,c,.5);for(const k of m.et){const n=store.get('eT_'+k,0);if(n<2){store.set('eT_'+k,n+1);later(.9,()=>toast(ETT[k],'#ffe27a'));break}}}
function eliteOut(m){ELA.visible=false;$('elN').hidden=true;run.el=null;if(!m.et.includes('boom'))return;const x=m.x,z=m.z,at=m.at;ringFx(x,z,2.9,'#ff4a3a',1.2,1);sfx('cue');later(1.2,()=>{if(run.phase!=='fight'&&run.phase!=='clear')return;boomAt(x,z,3.4,'#ffb06a');sfx('boom');for(let i=0;i<14;i++)skEmit('flame',{x:x+rr(1.5),y:.3+Math.random()*1.4,z:z+rr(1.5),vx:rr(5),vy:2+Math.random()*3,vz:rr(5),dr:2,l:.6,s0:1.5,s1:.4,c:pick(['#ffdf7a','#ff9a3a','#ff5a1e'])});for(const q of foes(x,z,2.9))hit(q,2.6,{kb:6,big:1,sk:1,stun:.5,a:Math.atan2(q.x-x,q.z-z)});if(inR(x,z,2.9))hurt(at*1.1,x,z,null)})}
function eliteStep(){const m=run.el,on=m&&rpgOn&&RPG.M.includes(m)&&m.st!=='die'&&!ULT.on;ELA.visible=!!on;let n=0;
  if(on){ELA.position.set(m.x,0,m.z);const s=(m.r+.45)*(1+.05*Math.sin(T0*6));ELA.scale.set(s,1,s);ntAt('elN',m,0,`${m.nw?'<small>처음 만났어요</small>':''}${m.nm}`,20);if(m.et.includes('guard'))for(const q of RPG.M){if(q===m||q.st==='die'||q.st==='in'||n>7)continue;const b=BUB[n++],h=q.K.fly?1.35*q.k:q.K.top*q.k;b.visible=true;b.position.set(q.x,q.K.fly?q.K.eye*q.k:Math.max(.6,h*.5),q.z);b.scale.setScalar(Math.max(1.5,h*1.15)*(1+.04*Math.sin(T0*5+n)))}}
  else if(!$('elN').hidden)$('elN').hidden=true;for(;n<8;n++)if(BUB[n].visible)BUB[n].visible=false}
/* ---------- 전설: 떨어지는 순간, 고르기, 재주 효과 ---------- */
function landFx(l){const r=l.v.r,p=l.g.position,c=r===4?'#ff8a1e':'#ff5fc8';ringFx(p.x,p.z,r===4?3.4:2.2,c,.55);ringFx(p.x,p.z,r===4?2:1.3,'#ffffff',.4);for(let i=0;i<(r===4?16:7);i++)spawn('star',p.x+rr(.4),.4,p.z+rr(.4),rr(3),2+Math.random()*4,rr(3),.8,.34);if(r===4){sfx('legend');say('전설이다!',true);cam.shake=Math.max(cam.shake,.5);P.slow=.3;P.slowT=Math.max(P.slowT||0,.4)}else sfx('unique')}
function pickThree(){const sh=a=>{a=a.slice();for(let i=a.length;i-->1;){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a},eq=k=>TRT[k].s>=0&&S.sl.includes(TRT[k].s),own=trPool().filter(k=>!TR.has(k)),P_=sh(own.length>2?own:trPool()).sort((a,b)=>eq(b)-eq(a)).slice(0,3),sl=sh(['w','c','h','n']);return P_.map((k,i)=>{const it=makeItem(sl[i],run.stage+1,4);it.u=k;return it})}
const pkCards=()=>`<p>전설 상자! 하나만 골라요</p>`+S.pk.map((i,n)=>`<button data-p="${n}" class="lgd">${ico(i.s,i.r,i.m)}<span>${i.n}<small>${TRT[i.u].d}</small></span><em>고르기</em></button>`).join('');
function takePick(n){const i=S.pk&&S.pk[n];if(!i)return;S.pk=null;S.lf=1;regLook(i);equip(i);save();sfx('legend');result(true);toast(`${i.n}! ${TRT[i.u].n}`,'#ffb04a')}
function gasBoom(x,z,l){const L=foes(x,z,4.6),f=L.some(m=>m.burn>0);boomAt(x,z,f?6:4.6,f?'#ff9a3a':'#d9f06a');sfx('boom');for(let i=0;i<22;i++){const a=Math.random()*6.28,v=3+Math.random()*6;skEmit(f?'flame':'puff',{x,y:.4+Math.random(),z,vx:Math.cos(a)*v,vy:1+Math.random()*2,vz:Math.sin(a)*v,dr:2,l:.75,s0:1.2,s1:f?.5:2.6,c:f?pick(['#ffdf7a','#ff9a3a','#ff5a1e']):pick(['#d9f06a','#b6dc46','#eef79a'])})}for(const m of L)hit(m,(1.4+.15*l)*(f?2:1),{kb:6,big:1,sk:1,stun:.5,a:Math.atan2(m.x-x,m.z-z)})}
let zpI=0;function zapAt(m,mul){const O=skMesh(),b=O.bolt[zpI++%7];b.t=0;b.g.visible=true;b.g.position.set(m.x,0,m.z);b.b.rotation.y=Math.PI;b.b.scale.set(zpI%2?1:-1,1,1);sfx('zap');ringFx(m.x,m.z,1.9,'#ffe86a',.26);hit(m,mul,{kb:1,big:1,stun:.6,sk:1,zap:1})}
/* ---------- 줍자마자 팔기, 옷장 ---------- */
function regLook(i){if(!i)return;if(i.s==='w'||S.lk[i.s].includes(i.m))return;S.lk[i.s].push(i.m)}
function junkIt(i){return!!S.as&&i.r<3&&!!S.eq[i.s]&&worth(i)<=worth(S.eq[i.s])*(i.r===2?.8:1)}
function lookOf(k){const w=S.wr[k];return w==='-'?null:w?{m:w,r:S.eq[k]?S.eq[k].r:0}:S.eq[k]}
let LKU='';function lkImg(){const L=[...RPG.M.map(m=>m.g),...LOOT.map(l=>l.g),ELA,...BUB,...(PAL.m?[PAL.m.g]:[]),...(BF?[BF.m.g]:[]),...RPOOL.flatMap(q=>[q.a,q.b])].filter(g=>g.visible);for(const g of L)g.visible=false;try{SNS.view={y:D.yaw+.62,d:5.0};LKU=snapBao()}catch(e){LKU=''}for(const g of L)g.visible=true}
function lookTab(){const n=['c','h','n'].reduce((a,k)=>a+S.lk[k].length,0),N=KIND.c.length+KIND.h.length+KIND.n.length;
  return`<div class="rw"><p class="gold">옷장 ${n} / ${N}</p><button data-bk="1">장비로 돌아가기</button></div>${LKU?`<img class="lkp" src="${LKU}" alt="지금 바오 모습">`:''}<p>한 번 얻은 옷은 언제든 입어요. 성능은 장비 그대로예요</p>`+['c','h','n'].map(k=>`<p class="sh">${SLOT[k]}</p><div class="lkr"><button data-lk="${k}:" class="${S.wr[k]?'':'on'}">장비대로</button><button data-lk="${k}:-" class="${S.wr[k]==='-'?'on':''}">안 입기</button>${KIND[k].map(q=>{const h=S.lk[k].includes(q[1]);return`<button ${h?`data-lk="${k}:${q[1]}"`:'disabled'} class="${h?'':'no'}${S.wr[k]===q[1]?'on':''}" aria-label="${h?q[0]:'아직 없는 옷'}">${ico(k,0,q[1])}</button>`}).join('')}</div>`).join('')}
/* ---------- 친구 수첩 ---------- */
let frSel=null;const homeOf=t=>{const L=THEME.filter(h=>h.m.includes(t)).map(h=>h.n);if(['golem','imp','dragon'].includes(t))L.push('13단계부터 숲');return L.join(', ')};
function frTab(){const n=MONK.filter(isFr).length,B_=BOSS.flat(),bn=B_.filter((_,i)=>S.bb[i]).length,s=frSel;let d='';
  if(s!=null){if(s<13){const t=MONK[s],q=S.fr[t],k=q?q.h:0,N=frN(t),f=isFr(t),sn=S.seen[t]||q;d=`<div class="det stk frd"><span class="mi" ${pIx(s)}></span><b>${sn?MON[t].n:'아직 못 만났어요'} <span style="color:#e2557f">${'♥'.repeat(k)}${'♡'.repeat(N-k)}</span></b><p>${f?PALD[t]:`사는 곳: ${homeOf(t)}`}</p>${f?`<button class="go" data-pa="${t}">${S.pal===t?'오늘은 쉬기':'같이 가기'}</button>`:`<p>단계를 깨면 가끔 다가와요. 하트 ${N}개가 차면 친구가 돼요</p>`}</div>`.replace('class="mi"',`class="mi${sn?'':' dim'}"`)}
    else{const i=s-13;d=`<div class="det stk frd"><span class="mi${S.bb[i]?'':' dim'}" ${pIx(s)}></span><b>${S.bb[i]?B_[i][1]:'아직 못 만난 보스'}</b><p>사는 곳: ${THEME[i>>1].n}</p><p>${S.bb[i]?'바오가 이겼어요!':'3단계마다 한 마리씩 나타나요'}</p></div>`}}
  return`<p class="gold">친구 ${n} / 13, 이긴 보스 ${bn} / 8</p><p>같이 가는 친구는 한 마리. 산책에도 따라와요</p><div class="frg">${MONK.map((t,i)=>{const q=S.fr[t],k=q?q.h:0,sn=S.seen[t]||q;return`<button data-fi="${i}" class="${sn?'':'no'}${s===i?' on':''}${S.pal===t?' pl':''}"><span class="mi" ${pIx(i)}></span><small>${sn?MON[t].n:'?'}</small><i>${S.pal===t?'같이 가요':'♥'.repeat(k)+(sn?'♡'.repeat(frN(t)-k):'')}</i></button>`}).join('')}</div><p class="sh">이긴 보스</p><div class="frg">${B_.map((b,i)=>`<button data-fi="${i+13}" class="${S.bb[i]?'':'no'}${s===i+13?' on':''}"><span class="mi" ${pIx(i+13)}></span><small>${S.bb[i]?b[1]:'?'}</small></button>`).join('')}</div>`+d}
function frClick(d){if(d.ul!=null){const i=+d.ul;if(S.lv<ULTS[i].lv)toast(`${ULTS[i].lv}레벨에 배워요`);else{S.uf=S.uf===i?-1:i;sfx('equip')}return true}if(d.fi!=null){frSel=frSel===+d.fi?null:+d.fi;return true}if(d.pa){const on=S.pal===d.pa;palSet(on?null:d.pa);sfx('equip');toast(on?'혼자 가요':`${josa(MON[d.pa].n,'과','와')} 같이 가요`,'#ffc2dc');return true}if(d.bk){bagTab='eq';return true}if(d.lk){const[k,m]=d.lk.split(':');if(m)S.wr[k]=m;else delete S.wr[k];dress();sfx('equip');lkImg();return true}return false}
const frCard=()=>{const f=run.fr;if(!f)return'';const N=frN(f.t),n=MON[f.t].n,i=MONK.indexOf(f.t),x=f.nw&&S.pal!==f.t,T=f.nw?PALD[f.t]:`${'♥'.repeat(f.h)}${'♡'.repeat(N-f.h)} ${N-f.h}번 더 만나면 친구`;return`<${x?`button data-f="${f.t}"`:'div'} class="fc"><span class="mi" ${pIx(i)}></span><span>${f.nw?'새 친구! ':''}${n}<small>${T}</small></span>${x?'<em>같이 가기</em>':''}</${x?'button':'div'}>`};
Object.assign(SFX,{
  legend(){const t=AC.currentTime;[392,523,659,784,1047,1319,1568,2093].forEach((f,i)=>{O(t+i*.055,'triangle',f,0,.22,.003,.7,.5);O(t+i*.055,'square',f/2,0,.04,.003,.35,.4,{lp:2600})});O(t,'sine',98,0,.5,.004,.7,0);N(t+.38,'highpass',6500,0,.7,.16,.02,1.1,.5)},
  unique(){const t=AC.currentTime;[659,988,1319,1760].forEach((f,i)=>O(t+i*.06,'triangle',f,0,.20,.003,.42,.4))},
  sniff(){const t=AC.currentTime;for(let i=0;i<4;i++)N(t+i*.13,'bandpass',1500+i*120,0,1.4,.20,.02,.07,.1)}});
/* ========== 28. 필살기 네 가지: 도장, 난무, 왕바오, 대포 ========== */
const U1={go:.62,end:2.20,snap:2.80,fin:3.75},U2={grow:1.25,play:7.45,fin:8.15},U3={fire:1.05,end:3.65,fin:4.55};
const ULTS=[
  {n:'왕발바닥 도장',lv:1,ic:16,c:'#ffd34d',end:UT.end,d:'하늘에서 왕발바닥이 떨어져요. 화면을 두드리면 작은 발바닥이 더 쏟아져요'},
  {n:'번쩍 난무',lv:4,ic:18,c:'#6fdcff',end:U1.fin,d:'적 사이를 번개처럼 오가며 베고 한꺼번에 터뜨려요. 빨리 두드릴수록 더 많이 베어요'},
  {n:'왕바오 변신',lv:8,ic:19,c:'#ffb52e',end:U2.fin,d:'6초 동안 커다란 왕바오가 돼요. 걸어 다니며 쿵쿵 밟고, 공격을 누르면 뛰어올라 내려찍어요'},
  {n:'멍멍 대포',lv:12,ic:20,c:'#ff7fc4',end:U3.fin,d:'커다란 짖음을 쏴요. 조이스틱으로 방향을 돌리고, 두드릴수록 마지막 한 방이 세져요'}];
// uf: 하나만 쓰기(-1이면 돌아가며), un: 다음 차례
const ultOk=i=>S.lv>=ULTS[i].lv;
function ultNext(){if(S.uf>=0&&ultOk(S.uf))return S.uf;let i=S.un||0;for(let k=0;k<4&&!ultOk(i);k++)i=(i+1)%4;return i}
function ultAfter(u){let i=u;do i=(i+1)%4;while(!ultOk(i));return i}
const ultTab=()=>{const q=S.uf>=0&&ultOk(S.uf)?S.uf:-1;return`<p class="sh">필살기</p><div class="skg">${ULTS.map((o,i)=>`<button data-ul="${i}" class="${q===i?'on':''}${ultOk(i)?' eq':' lk'}" aria-pressed="${q===i}" aria-label="${o.n}">${icn(o.ic)}<small>${o.n}</small>${ultOk(i)?'':`<u>${o.lv}레벨</u>`}</button>`).join('')}</div><p>${q<0?'쓸 때마다 다음 필살기로 바뀌어요. 하나를 누르면 그것만 써요':`${ULTS[q].d}. 다시 누르면 돌아가며 써요`}</p>`};
/* 연출이 화면을 잡고 있는지, 몬스터가 멈춰 있는지 */
function ultCine(){if(!ULT.on)return false;const A=ULT.a;return A.u!==2||A.t<U2.grow}
function ultFrz(){const A=ULT.a;return A.u===0?A.hit<3:A.u===1?A.t<U1.snap:A.u===2?A.t<U2.grow:A.t<U3.fire}
/* 연타와 안내 글자 */
const hnt=(b,s,c)=>{const e=$('ultH');e.hidden=false;if(e.children[0].textContent!==b)e.children[0].textContent=b;if(e.children[1].textContent!==s)e.children[1].textContent=s;if(c!=null&&e.dataset.c!==c){e.dataset.c=c;e.className=c}};
function ultHint(){$('ultH').hidden=true}
function ultTap(){const A=ULT.a;if(!ULT.on||paused)return;if(A.u===2){if(!ultCine()&&!A.sl&&A.t<U2.play-.3){A.sl=.001;A.sx=null;sfx('jump')}return}
  const ok=A.u===0?A.t>UT.leap&&A.t<UT.pose:A.u===1?A.t>.25&&A.t<U1.end:A.t>U3.fire-.2&&A.t<U3.end;if(!ok||T0<(A.tt||0))return;A.tt=T0+.045;A.tp=Math.min(30,A.tp+1);const e=$('ultH');if(!e.hidden){e.classList.remove('p');void e.offsetWidth;e.classList.add('p')}sfx('tick2')}
document.addEventListener('pointerdown',e=>{if(!ULT.on||paused||ULT.a.u===2||e.target.closest&&e.target.closest('#joy'))return;ultTap()},true);
// 마지막 한 방은 숫자를 따로 띄우지 않고 합계 하나로 크게
function ultSum(f){const L=RPG.M.filter(m=>m.st!=='die').map(m=>[m,m.hp]);f();const s=L.reduce((a,[m,h])=>a+Math.max(0,h-m.hp),0);if(s>0)hnt(Math.round(s).toLocaleString('ko-KR')+'!',L.length>1?`${L.length}마리에게 한꺼번에`:'한 방에','s')}
/* ---------- 그림 준비 ---------- */
const UL2={ln:[],rg:[],tx:[]};let lnI=0;
function ultMesh2(g){
  const pl=new THREE.PlaneGeometry(1,1),lt=canvasTex(256,64,x=>{for(let i=0;i<256;i++){const u=i/255,h=Math.pow(Math.sin(u*Math.PI),.55)*30,q=x.createLinearGradient(0,32-h,0,32+h);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,255,255,1)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(i,32-h,1.5,h*2)}}),
    M=(o={})=>new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,fog:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,...o});
  for(let i=0;i<26;i++){const o=new THREE.Group(),a=new THREE.Mesh(pl,M({map:lt})),b=new THREE.Mesh(pl,M({map:lt}));a.renderOrder=11;b.renderOrder=12;o.add(a,b);o.matrixAutoUpdate=true;g.add(o);UL2.ln.push({o,a,b,t:9})}
  // 대포: 겉빛, 줄무늬, 심지, 소리 고리, 글자
  const st=canvasTex(256,256,(x,w,h)=>{for(let i=0;i<40;i++){const y=Math.random()*h,l=60+Math.random()*190,a=Math.random()*w;x.strokeStyle=`rgba(255,255,255,${.25+Math.random()*.65})`;x.lineWidth=2+Math.random()*9;for(const o of[-h,0,h]){x.beginPath();x.moveTo(a,y+o);x.lineTo(a,y+o+l);x.stroke()}}});st.wrapS=st.wrapT=THREE.RepeatWrapping;
  const cy=(a,b)=>{const q=new THREE.CylinderGeometry(b,a,1,30,1,true);q.translate(0,.5,0);q.rotateX(Math.PI/2);return q},B=new THREE.Group(),
    o1=new THREE.Mesh(cy(.45,1),M({depthTest:true,opacity:.42,side:THREE.FrontSide})),o2=new THREE.Mesh(cy(.36,.82),M({depthTest:true,map:st,opacity:.9})),o3=new THREE.Mesh(cy(.22,.5),new THREE.MeshBasicMaterial({color:'#fffdf4',transparent:true,opacity:.95,fog:false,depthWrite:false}));
  o1.renderOrder=7;o2.renderOrder=8;o3.renderOrder=6;B.add(o1,o2,o3);g.add(B);Object.assign(UL2,{B,o1,o2,o3,st});
  const rgG=new THREE.RingGeometry(.80,1,44);for(let i=0;i<8;i++){const m=new THREE.Mesh(rgG,M({depthTest:true}));m.renderOrder=9;g.add(m);UL2.rg.push(m)}
  const tt=canvasTex(256,256,x=>{x.font=`190px ${getComputedStyle(document.body).fontFamily}`;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.strokeStyle='#4a0d33';x.lineWidth=34;x.strokeText('멍',128,138);x.strokeStyle='#fff';x.lineWidth=14;x.strokeText('멍',128,138);const q=x.createLinearGradient(0,50,0,220);q.addColorStop(0,'#fff6b0');q.addColorStop(.5,'#ffc02e');q.addColorStop(1,'#ff5a8a');x.fillStyle=q;x.fillText('멍',128,138)});
  for(let i=0;i<7;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tt,transparent:true,depthWrite:false,depthTest:false,fog:false}));s.renderOrder=13;g.add(s);UL2.tx.push({s,t:9})}
  UL2.orb=new THREE.Sprite(ULT.halo?ULT.halo.material.clone():new THREE.SpriteMaterial({map:canvasTex(128,128,x=>{const q=x.createRadialGradient(64,64,4,64,64,63);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.28,'rgba(255,255,255,.75)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,128,128)}),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));UL2.orb.renderOrder=10;g.add(UL2.orb)}
const ulv=V(0,0,0),ulw=V(0,0,0),ulx=V(0,0,0),uly=V(0,0,0),ulm=new THREE.Matrix4();
function lineAdd(a,b,w,c){const q=UL2.ln[lnI++%UL2.ln.length];Object.assign(q,{t:0,a0:a.clone(),b0:b.clone(),w});q.a.material.color.set(c);q.b.material.color.set('#ffffff');q.o.visible=true;return q}
// k: 터질 때 굵어졌다 사라지는 정도(0~1)
function lineStep(dt,k){for(const q of UL2.ln)if(q.o.visible){q.t+=dt;ulx.copy(q.b0).sub(q.a0);const L=ulx.length();ulv.copy(q.a0).addScaledVector(ulx,.5);ulx.normalize();ulw.copy(CAM.position).sub(ulv).normalize();uly.crossVectors(ulw,ulx).normalize();ulw.crossVectors(ulx,uly);ulm.makeBasis(ulx,uly,ulw);q.o.quaternion.setFromRotationMatrix(ulm);q.o.position.copy(ulv);const e=eo(q.t/.10),s=1+Math.max(0,1-q.t*7)*1.6;q.a.scale.set(L*1.25*e,q.w*s*(1+k*5),1);q.b.scale.set(L*1.2*e,q.w*.34*s*(1+k*7),1);q.a.material.opacity=.95*(1-k);q.b.material.opacity=1-k*k;if(k>=1)q.o.visible=false}}
const snapLegs=()=>{for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}};
// 연출 중에는 쓰러뜨리지 않고 체력 1을 남겨, 마지막 한 방에 함께 터지게
function ultTick(m,mul,o){if(m.boss){hit(m,Math.min(mul,m.mh*.010/ST.at),{...o,ul:1,so:1,sk:1});return}const h=m.hp;m.hp+=1e7;hit(m,mul,{...o,ul:1,so:1,sk:1});m.hp=Math.max(1,Math.min(h,m.hp-1e7))}
const ULA=[null,
/* ---------- 1. 번쩍 난무 ---------- */
(A,dt)=>{const t=A.t,c=A.c,o={hx:0,lg:0,hy:0,by:0};P.inv=Math.max(P.inv,.5);D.moveK=.01;D.v=0;
  ultDim(t<U1.snap?.96*ss(0,.28,t):.96*(1-ss(U1.snap+.12,U1.snap+.75,t)));
  if(t<U1.go){D.standW=1;D.wx+=(-.95-D.wx)*damp(16,dt);D.wa+=(.55-D.wa)*damp(16,dt);D.wy=-.35;o.lg=-.34*ss(0,.3,t);o.hx=.12;if(!A.gl&&t>.34){A.gl=1;sfx('cue');spawn('star',D.x+Math.sin(D.yaw)*.9,2.2,D.z+Math.cos(D.yaw)*.9,0,0,0,.30,.95)}if(Math.random()<dt*50)spawn('star',D.x+rr(1.6),.1,D.z+rr(1.6),0,3+Math.random()*3,0,.4,.26);const m=foes(D.x,D.z,40)[0];if(m)A.yaw=Math.atan2(m.x-D.x,m.z-D.z)}
  else if(t<U1.end){D.standW=0;D.thrust=1;if(!A.st){A.st=1;for(const q of UL2.ln)q.a.material.depthTest=q.b.material.depthTest=false;A.nt=t;A.n=0;sfx('ultGo');$('ultO').className=''}
    hnt('연타!',`${A.n}번 베기`,'');
    if(t>=A.nt){const iv=Math.max(.075,.165-.0085*A.tp),L=RPG.M.filter(m=>m.st!=='die'&&m.st!=='in'),m=L.length?L[A.n%L.length]:null,a0=m?Math.atan2(m.x-D.x,m.z-D.z):Math.random()*6.28,tx=m?m.x:A.x+rr(3),tz=m?m.z:A.z+rr(3),d=Math.hypot(tx-D.x,tz-D.z),a=d<1.5?Math.random()*6.28:a0+rr(.35),ov=2.2+Math.random()*1.6+(m?m.r:0);
      A.p0=[D.x,D.z];let x=tx+Math.sin(a)*ov,z=tz+Math.cos(a)*ov;const R0=Math.hypot(x,z),Rm=(D.arena||20)-1;if(R0>Rm){x*=Rm/R0;z*=Rm/R0}A.p1=[x,z];A.t0=t;A.iv=iv;A.nt=t+iv;A.n++;A.yaw=Math.atan2(x-D.x,z-D.z);
      const y=.7+Math.random()*1.3,s=rr(.9);lineAdd(ulv.set(A.p0[0]-Math.sin(A.yaw)*1.2,Math.max(.15,y-s),A.p0[1]-Math.cos(A.yaw)*1.2).clone(),ulw.set(x+Math.sin(A.yaw)*1.2,Math.max(.2,y+s),z+Math.cos(A.yaw)*1.2).clone(),.42,c);
      if(m){const k=Math.random()*3.14,h=Math.min(2.6,m.K.top*.55*m.k)+(m.K.fly?.5:0),q=2.4+m.r*1.6;lineAdd(ulv.set(m.x-Math.cos(k)*q,Math.max(.1,h-Math.sin(k)*q*.8),m.z+rr(.6)).clone(),ulw.set(m.x+Math.cos(k)*q,h+Math.sin(k)*q*.8,m.z+rr(.6)).clone(),.34,c);slashFx(m.x,h,m.z,Math.random()*6.28,3.2+m.r,.16);ultTick(m,.55,{kb:0});for(const e of foes(m.x,m.z,1.5))if(e!==m)ultTick(e,.35,{kb:0})}
      sfx('swing',A.n%3===0?3:2);if(A.n%4===0)sfx('zap');cam.shake=Math.max(cam.shake,.22)}
    const q=eo((t-A.t0)/A.iv);D.x=gl(A.p0[0],A.p1[0],q);D.z=gl(A.p0[1],A.p1[1],q);D.yaw=A.yaw;snapLegs();if(Math.random()<dt*60)spawn('star',D.x,1.2,D.z,rr(1),rr(1),rr(1),.3,.4)}
  else{D.thrust=0;const x=A.x,z=A.z-4.9;if(!A.ld){A.ld=1;D.x=x;D.z=Math.max(z,-(D.arena||20)+1);D.yaw=A.yaw=Math.PI;snapLegs();for(const n of NUM){n.t=9;n.e.hidden=true}for(const q of UL2.ln)q.a.material.depthTest=q.b.material.depthTest=true;sfx('land');puff(D.x,D.z,6,1);$('ultH').hidden=true;D.wx=.9}
    D.standW=1;D.hold=1;D.wx+=(-.08-D.wx)*damp(9,dt);D.wa+=(-.66-D.wa)*damp(9,dt);o.hx=-.10;A.look=t>U1.snap-.1?CAM.position:null;
    if(!A.sh&&t>U1.snap-.24){A.sh=1;sfx('parry');spawn('star',D.x-.5,2.5,D.z-.4,0,0,0,.3,.9)}
    if(!A.bm&&t>=U1.snap){A.bm=1;const n=Math.min(1.35,.85+.025*A.n);$('ultO').className='b';sfx('ultHit');cam.shake=1.2;const z0=A.z;ringFx(x,z0,11,'#ffffff',.5);ringFx(x,z0,8,c,.7);ULT.dome.visible=true;for(let i=0;i<30;i++){const a=Math.random()*6.283;spawn('star',x+Math.cos(a)*2,.6+Math.random()*2,z0+Math.sin(a)*2,Math.cos(a)*9,2+Math.random()*7,Math.sin(a)*9,.8,.5)}
      for(const m of RPG.M)if(m.st==='in')m.st='go';ultSum(()=>ultArea(x,z0,99,8*n,{kb:0,stun:2,big:1,cr:1,nn:1}));for(const m of RPG.M)if(m.st!=='die'&&!m.boss&&!m.K.heavy)m.hv=8+Math.random()*3;P.slow=.25;P.slowT=.40;D.happy=3}
    if(A.bm&&!A.bk&&t>U1.snap+.35){A.bk=1;D.bark=0;D.barks=1;sfx('bark',0)}
    const d=ULT.dome;if(d.visible){const q=cl((t-U1.snap)/.7),s=1+10*eo(q);d.position.set(x,0,A.z);d.scale.set(s,s*.62,s);d.material.uniforms.o.value=1-q;if(q>=1)d.visible=false}}
  lineStep(dt,t<U1.snap?0:cl((t-U1.snap)/.42));return o},
/* ---------- 2. 왕바오 변신 ---------- */
(A,dt)=>{const t=A.t,u=ULT,c=A.c,o={hx:0,lg:0,hy:0,by:0};P.inv=Math.max(P.inv,.5);D.standW=0;const M=2.7;
  if(t<U2.grow){ultDim(.62*ss(0,.25,t)*(1-ss(1.0,U2.grow,t)));D.moveK=.01;D.v=0;A.yaw=Math.PI;const K=[1,1.5,1.25,2.05,1.65,M],q=cl(t/1.1)*5,i=Math.min(4,Math.floor(q)),f=q-i;D.big=gl(K[i],K[i+1],eo(f*1.8));if(A.gi!==i){A.gi=i;sfx('grow',i);ringFx(D.x,D.z,2+i*1.1,i%2?'#ffffff':c,.4);puff(D.x,D.z,5,1.2);cam.shake=Math.max(cam.shake,.22+.08*i)}
    o.hx=-.28;u.aura.position.set(D.x,0,D.z);u.aura.rotation.y=t*5;u.aura.scale.set(D.big,1+.1*Math.sin(t*31),D.big);u.aura.material.opacity=.7*(1-ss(.95,U2.grow,t));if(Math.random()<dt*60)spawn('star',D.x+rr(D.big),.2,D.z+rr(D.big),0,4+Math.random()*3,0,.6,.4);A.look=CAM.position;return o}
  A.look=null;
  if(!A.pl){A.pl=1;D.big=M;u.aura.visible=false;ultDim(0);$('ultO').className='';document.body.classList.remove('ult');document.body.classList.add('big');sfx('ultGo');SFX_bark(.62,1);D.bark=0;D.barks=2;ringFx(D.x,D.z,9,c,.6);for(const m of RPG.M)m.g.visible=true}
  if(t<U2.play){const left=Math.min(6,Math.ceil(U2.play-t));hnt('왕바오!',A.sl?'쿵!':`공격을 누르면 점프 (${left}초)`,run.boss&&run.boss.st!=='die'?'g b2':'g');$('ultH').style.setProperty('--t',(100*(U2.play-t)/(U2.play-U2.grow)).toFixed(0)+'%');
    if(!RPG.M.length&&run.wave>=run.waves&&run.spawnT<=0){A.t=U2.play;return o}
    if(!A.sl){D.moveK=1;A.yaw=D.yaw;if(D.v>.05)bigMove((M-1)*D.v*dt,D.yaw)}
    else{D.moveK=.01;D.v=0;A.sl+=dt;const s=A.sl;if(A.sx==null){A.sx=D.x;A.sz=D.z;const m=foes(D.x,D.z,16)[0];if(m){A.yaw=Math.atan2(m.x-D.x,m.z-D.z);A.sg=Math.min(9,Math.max(0,Math.hypot(m.x-D.x,m.z-D.z)-1.5))}else{A.yaw=D.yaw;A.sg=4}}
      if(s<.62){const q=s/.62;D.air=true;D.fly=.02+5.2*Math.sin(Math.PI*Math.pow(q,.85));const e=ss(0,1,q);D.x=A.sx+Math.sin(A.yaw)*A.sg*e;D.z=A.sz+Math.cos(A.yaw)*A.sg*e;o.hx=q<.5?-.35:.3}
      else if(D.air){D.fly=null;D.air=false;D.y=0;D.vy=0;D.land=1;snapLegs();boomAt(D.x,D.z,7.2,c);ringFx(D.x,D.z,5,'#ffffff',.4);sfx('boom');cam.shake=.95;finFx(D.x,D.z);puff(D.x,D.z,10,1.8);for(let i=0;i<16;i++){const a=i*.393;skEmit('rock',{x:D.x+Math.cos(a)*2.4,y:.3,z:D.z+Math.sin(a)*2.4,vx:Math.cos(a)*6,vy:5+Math.random()*4,vz:Math.sin(a)*6,g:17,l:.9,s0:.28,s1:.18,vr:7,c:PARK.visible?'#8a5330':'#6d7488'})}
        {const n=foes(D.x,D.z,6.4).length;if(n>2&&(A.xt||0)<2){A.xt=(A.xt||0)+.5;A.t-=.5;num(D.x,7.5,D.z,'+0.5초!','#ffe27a',true);sfx('rare')}}
        for(const m of foes(D.x,D.z,6.4)){hit(m,m.boss?Math.min(3.4,m.mh*.05/ST.at):4.4,{ul:1,sk:1,big:1,kb:7,stun:1,ln:3,a:Math.atan2(m.x-D.x,m.z-D.z)});if(m.st!=='die'&&!m.boss&&!m.K.heavy)m.hv=9}P.slow=.35;P.slowT=.12}
      if(s>.98)A.sl=0}
    A.bt=(A.bt||0)-dt;if(A.bt<=0&&!D.air){A.bt=.34;for(const m of foes(D.x,D.z,2.3))giantHit(m,.7)}
    // 작은 몬스터는 깜짝 놀라 도망감
    for(const m of RPG.M)if(!m.boss&&m.st!=='die'&&m.st!=='in'){const x=m.x-D.x,z=m.z-D.z,d=Math.hypot(x,z)||1;m.cd=Math.max(m.cd,.6);if(m.st==='wind'){m.st='go';m.wind=0}if(d<6.5){const k=m.K.sp*dt*9*(m.K.heavy?.6:1);m.vx+=x/d*k;m.vz+=z/d*k;if(Math.random()<dt*2.2)skEmit('drop',{x:m.x+rr(.3),y:m.K.top*m.k+.2,z:m.z,vx:rr(2),vy:3,vz:rr(2),g:10,l:.5,s0:.24,s1:.12})}}
    return o}
  if(!A.ed){A.ed=1;A.sl=0;if(D.air){D.fly=null;D.air=false;D.y=0;snapLegs()}D.v=0;$('ultH').hidden=true;SFX_bark(.55,1);D.bark=0;D.barks=2;sfx('ultHit');cam.shake=.9;for(let i=0;i<4;i++)later(.07*i,()=>ringFx(D.x,D.z,13-i*2,i%2?'#ffffff':c,.55));for(const m of foes(D.x,D.z,10))hit(m,m.boss?Math.min(5,m.mh*.07/ST.at):7,{ul:1,sk:1,big:1,cr:1,kb:9,stun:1.4,a:Math.atan2(m.x-D.x,m.z-D.z)})}
  D.moveK=.01;o.hx=-.3;const q=cl((t-U2.play-.22)/.42);if(q>0&&!A.pf){A.pf=1;sfx('pop');puff(D.x,D.z,14,2.2);document.body.classList.remove('big')}D.big=gl(M,1,eo(q)+.12*Math.sin(q*Math.PI*3)*(1-q));return o},
/* ---------- 3. 멍멍 대포 ---------- */
(A,dt)=>{const t=A.t,c=A.c,o={hx:0,lg:0,hy:0,by:0},B=UL2.B,orb=UL2.orb;P.inv=Math.max(P.inv,.5);D.moveK=.01;D.v=0;D.standW=0;WPN.visible=false;
  ultDim(t<U3.end?.72*ss(0,.3,t):.72*(1-ss(U3.end+.15,U3.end+.7,t)));
  const aim=()=>{let b=null,bd=9;for(const m of RPG.M){if(m.st==='die')continue;const e=Math.atan2(m.x-D.x,m.z-D.z),q=Math.abs(angd(e-A.ay))+Math.hypot(m.x-D.x,m.z-D.z)*.02-(m.boss?.5:0);if(q<bd){bd=q;b=e}}return b};if(A.ay==null){A.ay=D.yaw;const b=aim();if(b!=null)A.ay=b}
  A.yaw=A.ay;const sn=Math.sin(D.yaw),cs=Math.cos(D.yaw);B.g_=B.g_||0;const mx=D.x+sn*1.75,mz=D.z+cs*1.75,my=2.02;
  if(t<U3.fire){o.hx=-.50*ss(0,.5,t);o.lg=-.22*ss(0,.5,t);const q=ss(.1,1,t);orb.visible=true;orb.material.color.set(c);orb.material.opacity=1;orb.position.set(mx,my+.45,mz);orb.scale.setScalar(.3+2.1*q*(1+.12*Math.sin(t*50)));for(let i=0;i<2;i++)if(Math.random()<dt*55){const a=Math.random()*6.28,r=3+Math.random()*2.5,y=.4+Math.random()*3.4,l=.42;spawn('star',mx+Math.cos(a)*r,y,mz+Math.sin(a)*r,-Math.cos(a)*r/l,(my+.4-y)/l,-Math.sin(a)*r/l,l,.42)}cam.shake=Math.max(cam.shake,.24*q);return o}
  const lv=A.tp>=20?2:A.tp>=10?1:0,R0=[1.35,1.8,2.25][lv]+.02*(A.tp-lv*10),len=25,c2=[c,'#ffc23a','#5ff0ff'][lv];if(lv!==(A.lv||0)){A.lv=lv;sfx('rare');cam.shake=.7;ringFx(D.x,D.z,6,c2,.45)}
  if(t<U3.end){if(!A.st){A.st=1;$('ultO').className='b';sfx('cannon');cam.shake=1;SFX_bark(.6,1)}
    hnt(['연타!','더 크게!','최대!'][lv],A.tp?`멍 x${A.tp}`:'조이스틱으로 돌려요','c');const i=A.in;let w=null;if(i&&i.m>.25)w=Math.atan2(i.x,i.z);else w=aim();if(w!=null)A.ay+=cl(angd(w-A.ay),-(i&&i.m>.25?3.6:1.9)*dt,(i&&i.m>.25?3.6:1.9)*dt);D.yaw=A.ay;
    D.bark=(t*2.6%1)*.30;D.barks=2;o.hx=.06;o.lg=-.16+.05*Math.sin(t*44);orb.position.set(mx,my,mz);orb.scale.setScalar(4.2+.7*Math.sin(t*47));
    const on=Math.min(1,(t-U3.fire)*6)*Math.min(1,(U3.end-t)*8),w_=R0*(1+.09*Math.sin(t*53))*on;B.visible=true;B.position.set(mx,my,mz);B.rotation.y=D.yaw;B.scale.set(w_,w_,len*Math.min(1,(t-U3.fire)*5));orb.material.color.set(c2);UL2.o1.material.color.set(c2);UL2.o2.material.color.set(c2).lerp(new THREE.Color('#ffffff'),.35);UL2.st.offset.y-=dt*4.5;UL2.o3.material.opacity=.92;
    UL2.rg.forEach((r,k)=>{const p=(t*1.5+k/8)%1;r.visible=on>.2;r.position.set(mx+sn*p*len,my,mz+cs*p*len);r.rotation.set(0,D.yaw,0);r.scale.setScalar(R0*(1.15+.95*p));r.material.color.set(k%2?'#ffffff':c2);r.material.opacity=.75*(1-p)});
    A.tx=(A.tx||0)-dt;if(A.tx<=0){A.tx=Math.max(.15,.30-.006*A.tp);const q=UL2.tx.find(q=>q.t>.95)||UL2.tx[0];Object.assign(q,{t:0,a:D.yaw,x:mx,z:mz,r:rr(.3),y:rr(.5)});sfx('woof')}
    A.kt=(A.kt||0)-dt;if(A.kt<=0){A.kt=.13;cam.shake=Math.max(cam.shake,.26);for(const m of RPG.M.slice()){if(m.st==='die'||m.st==='in')continue;const x=m.x-D.x,z=m.z-D.z,f=x*sn+z*cs,p=Math.abs(x*cs-z*sn);if(f>-.3&&f<len&&p<R0+m.r){ultTick(m,.50,{kb:0,a:D.yaw});if(m.st==='die')continue;if(!m.boss){m.vx+=sn*(m.K.heavy?1.2:3.4);m.vz+=cs*(m.K.heavy?1.2:3.4);m.stun=Math.max(m.stun,.35);if(m.st==='wind'){m.st='go';m.wind=0}}burstFx(m.x,1.3,m.z,1.5)}}}
    for(let k=0;k<2;k++)if(Math.random()<dt*50){const p=Math.random()*12;spawn('star',mx+sn*p+rr(R0),my+rr(R0),mz+cs*p+rr(R0),sn*9,rr(1),cs*9,.35,.4)}}
  else{if(!A.fn){A.fn=1;$('ultH').hidden=true;B.visible=orb.visible=false;for(const r of UL2.rg)r.visible=false;$('ultO').className='';void $('ultO').offsetWidth;$('ultO').className='b';SFX_bark(.5,1);sfx('ultHit');cam.shake=1.3;D.bark=0;D.barks=2;const x=D.x+sn*6,z=D.z+cs*6;for(let i=0;i<5;i++)later(.07*i,()=>ringFx(D.x,D.z,15-i*2,i%2?'#ffffff':c,.6));ULT.dome.visible=true;A.dx=x;A.dz=z;const q=UL2.tx[0];Object.assign(q,{t:0,a:D.yaw,x:mx,z:mz,r:0,y:2.2,big:1});for(const n of NUM){n.t=9;n.e.hidden=true}ultSum(()=>ultArea(D.x,D.z,99,4.6+.13*A.tp,{kb:7,stun:2,big:1,cr:1,nn:1}));P.slow=.25;P.slowT=.40;D.happy=3}
    const q=cl((t-U3.end)/.75),d=ULT.dome,s=1+12*eo(q);d.visible=q<1;d.position.set(D.x,0,D.z);d.scale.set(s,s*.6,s);d.material.uniforms.o.value=1-q;o.hx=-.2*(1-q)}
  for(const q of UL2.tx)if(q.t<1){q.t+=dt*1.25;const p=Math.min(1,q.t),d=q.big?2.2*eo(p):15*p,s=q.big?2.5+3.6*eo(p*1.6):1.6+2.6*p;q.s.visible=p<1;q.s.position.set(q.x+Math.sin(q.a)*d,2.6+q.y+1.2*p,q.z+Math.cos(q.a)*d);q.s.scale.setScalar(s);q.s.material.rotation=q.r;q.s.material.opacity=p<.7?1:(1-p)/.3;if(p>=1)q.big=0}
  return o}];
/* ---------- 큰 몸: 뼈를 다 맞춘 뒤 통째로 키움 ---------- */
function bigPose(){const k=D.big;DOG.scale.setScalar(k);DOG.updateMatrixWorld(true);furU.uBig.value=k;WPN.position.set(D.x+(WPN.position.x-D.x)*k,D.y+(WPN.position.y-D.y)*k,D.z+(WPN.position.z-D.z)*k);WPN.scale.multiplyScalar(k);WPN.updateMatrixWorld(true);if(D.dual){WP2.position.set(D.x+(WP2.position.x-D.x)*k,D.y+(WP2.position.y-D.y)*k,D.z+(WP2.position.z-D.z)*k);WP2.scale.multiplyScalar(k);WP2.updateMatrixWorld(true)}}
// 발이 미끄러지지 않게 발자리도 같이 옮김
function bigMove(d,a){const x=Math.sin(a)*d,z=Math.cos(a)*d;D.x+=x;D.z+=z;for(const L of LEGS)for(const p of[L.p,L.from,L.to,L.sf]){p.x+=x;p.z+=z}}
function giantHit(m,mul){if(m.boss){hit(m,Math.min(mul,m.mh*.010/ST.at),{ul:1,so:1,sk:1,kb:0});return}hit(m,mul,{ul:1,so:1,sk:1,kb:2,a:Math.atan2(m.x-D.x,m.z-D.z)});if(m.st!=='die'){m.flat=Math.max(m.flat||0,.85);m.stun=Math.max(m.stun,.5)}}
let gsT=0;function giantStep(L){const A=ULT.on&&ULT.a;if(!A||A.u!==2||ultCine()||A.ed)return;const x=D.x+(L.p.x-D.x)*D.big,z=D.z+(L.p.z-D.z)*D.big;later(0,()=>{if(T0-gsT>.11){gsT=T0;sfx('stomp');cam.shake=Math.max(cam.shake,.30)}ringFx(x,z,2.3,'#ffe9c0',.3);puff(x,z,3,1.3);for(const m of foes(x,z,1.5))giantHit(m,1.6)})}
/* ---------- 카메라 ---------- */
function ultEye(A){const t=A.t;return A.u===1&&t>U1.go&&t<U1.end?[A.x,1.4,A.z]:[D.x,1.6*(D.big||1),D.z]}
const calm2=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);
function ultCam2(A){const t=A.t,tall=CAM.aspect<.8,S_=tall?1.25:1;let k=1;un.copy(CAM.position);uq.copy(CAM.quaternion);
  if(A.u===1){
    if(t<U1.go){const q=ss(0,U1.go,t),a=D.yaw+.85-.30*q,d=gl(6.4,4.6,q)*(tall?1.1:1.45);uc.set(D.x+Math.sin(a)*d,gl(1.3,1.0,q),D.z+Math.cos(a)*d);ut.set(D.x,1.65,D.z);k=ss(0,.18,t)}
    else if(t<U1.end){const a=-.55+.62*(t-U1.go),d=13.5*S_;uc.set(A.x+Math.sin(a)*d,7.2*S_,A.z-Math.cos(a)*d);ut.set(A.x,.9,A.z)}
    else{const q=ss(U1.end,U1.snap,t),e=ss(U1.snap,U1.snap+.5,t),d=gl(5.6,5.0,q)*(tall?1.25:1.5)+2.6*e;uc.set(D.x+(tall?1.0:1.5),gl(1.15,1.0,q)+.9*e,D.z-d*(tall?1.12:1));ut.set(D.x+(tall?.20:1.2),(tall?1.55:1.75)+.35*e,D.z+1.2);k=1-ss(U1.fin-.42,U1.fin-.02,t)}}
  else if(A.u===2){if(t>=U2.grow+.45)return;const b=D.big,q=ss(0,.9,t),d=(4.6+2.55*b)*(tall?1.25:1.5);uc.set(D.x+gl(2.4,1.2,q)*b*.7,.9+.15*b,D.z-d);ut.set(D.x,1.35*b,D.z);k=ss(0,.18,t)*(1-ss(U2.grow,U2.grow+.42,t))}
  else{if(t<U3.fire){const q=ss(0,U3.fire,t),a=D.yaw+1.15-.35*q,d=gl(7.4,5.2,q)*(tall?1.15:1);uc.set(D.x+Math.sin(a)*d,gl(1.4,1.1,q),D.z+Math.cos(a)*d);ut.set(D.x+Math.sin(D.yaw)*.6,1.95,D.z+Math.cos(D.yaw)*.6);k=ss(0,.18,t)}
    else{const e=ss(U3.fire,U3.fire+.16,t);uc.set(D.x,gl(8,11.5*S_,e),D.z-gl(9,13.5*S_,e));ut.set(D.x+Math.sin(D.yaw)*2.4,.9,D.z+Math.cos(D.yaw)*2.4+(tall?-.6:.6));k=1-ss(U3.fin-.45,U3.fin-.02,t)}}
  {const near=A.u===1?t<U1.go||t>=U1.end:A.u===2?t<U2.grow:t<U3.fire;if(near||A.nr){A.nr=near;for(const m of RPG.M){const dx=uc.x-D.x,dz=uc.z-D.z,L=Math.hypot(dx,dz)||1,f=((m.x-D.x)*dx+(m.z-D.z)*dz)/(L*L),h=Math.abs((m.x-D.x)*dz-(m.z-D.z)*dx)/L;m.g.visible=!near||!(f>-.1&&h<m.r+1.1*(D.big||1))}}}
  CAM.position.copy(uc);CAM.lookAt(ut);if(k<1){CAM.position.lerpVectors(un,uc,k);CAM.quaternion.slerpQuaternions(uq,CAM.quaternion.clone(),k)}
  if(cam.shake>0&&!calm2()){const q=Math.min(.5,cam.shake*cam.shake*.34)*k;CAM.position.x+=rr(q);CAM.position.y+=Math.abs(rr(q));CAM.position.z+=rr(q)}
  SKY.position.set(CAM.position.x,0,CAM.position.z)}
/* ---------- 소리 ---------- */
const SFX_bark=(p,v)=>{if(!muted&&AC){SFX.bark(0,p,v);SFX.bark(0,p*.5,v*.7)}};
Object.assign(SFX,{
  u1Up(){const t=AC.currentTime;duck(.9,2.6);N(t,'bandpass',300,5200,1.2,.42,.30,.24,.4);O(t,'sine',70,0,.5,.02,.55,.1);metal(t+.34,.10,2600,.9,.7)},
  u2Up(){const t=AC.currentTime;duck(.6,1.2);N(t,'lowpass',160,2400,1,.5,.9,.3,.2)},
  u3Up(){const t=AC.currentTime;duck(.75,1.1);for(const f of[55,82.5,110])O(t,'sawtooth',f,f*5,.11,.85,.2,.35,{lp:300,lp2:6000});N(t,'bandpass',400,7000,1.3,.5,.85,.18,.4)},
  grow(i){const t=AC.currentTime,f=220*2**(i*5/12);O(t,'square',f,f*1.9,.15,.004,.17,.2,{lp:3600});O(t,'triangle',f*2,f*3.8,.20,.004,.16,.25);kick(t,.7,120+i*12,46,.16)},
  stomp(){const t=AC.currentTime;kick(t,1.1,120,26,.30,.15);N(t,'lowpass',1400,90,.8,.75,.002,.22,.25);rubble(t,3,.14)},
  cannon(){const t=AC.currentTime;duck(.9,2.9);kick(t,1.3,260,24,.9,.3);N(t,'lowpass',8000,1100,.7,1.0,.002,.6,.5);for(const[f,d]of[[62,0],[93,7],[124,-6]])O(t,'sawtooth',f*1.25,f,.13,.03,2.5,.25,{lp:1500,lp2:800,det:d});N(t+.1,'bandpass',900,700,.9,.34,.15,2.3,.3)},
  woof(){const t=AC.currentTime;SFX.bark(1,rv(.72,.9),.55);kick(t,.45,190,60,.10)}});
/* ========== 29. 직업: 전사, 마법사, 궁수, 닌자 ========== */
const JOBS={
  war:{n:['전사','기사','성기사'],ic:25,at:12,c:'#ff8a3a',t:'가까이서 크게 베기',d:'체력과 방어력이 20% 높아요. 반격이 30% 더 세요',sk:12},
  mage:{n:['마법사','대마법사','별의 현자'],ic:26,at:29,c:'#9a6bff',t:'멀리서 터지는 마법탄',d:'마나가 40%, 스킬 피해가 20% 높아요',sk:13},
  arch:{n:['궁수','명사수','바람 사수'],ic:27,at:30,c:'#4cbf6a',t:'걸으며 쏘고 꿰뚫는 화살',d:'치명타가 10% 높고 이동이 8% 빨라요',sk:14},
  ninja:{n:['닌자','상급 닌자','그림자 대장'],ic:28,at:31,c:'#5a6bd8',t:'쌍검으로 빠르게 여러 번',d:'아주 빨라요. 다섯 번에 한 번 그림자가 같이 베어요',sk:15}};
const JLV=3,jTier=()=>S.lv>=30?2:S.lv>=15?1:0,jName=()=>S.job?JOBS[S.job].n[jTier()]:'',JRG=()=>S.job==='mage'||S.job==='arch';
// 직업별 무기 여섯 단계. 직업을 바꾸면 같은 단계 무기로 바뀜
const JW={war:['sword','axe','hammer','spear','great','royal'],mage:['wand','candy','star','mush','crystal','moon'],arch:['sling','bow','bonebow','gear','heart','wing'],ninja:['dagger','carrot2','kunai','claw','sickle','shuri']},JCM={stick:0,bone:1,carrot:2};
const reNm=i=>{i.n=[PRE[i.r],i.el?EL[i.el][0]:'',KW[i.m][0]].filter(Boolean).join(' ')};
function jConv(i,j){if(!i||i.s!=='w')return;const k=KW[i.m][3];if(j==='war'){if(i.cm){i.m=i.cm;delete i.cm}else if(k&&k!=='war')i.m=JW.war[JW[k].indexOf(i.m)];else return}else{if(k===j)return;let t;if(!k){t=JCM[i.m];i.cm=i.m}else t=JW[k].indexOf(i.m);i.m=JW[j][t]}reNm(i)}
const jAll=()=>[S.eq.w,...S.bag,...(S.pk||[]),...LOOT.filter(l=>l.k==='item').map(l=>l.v)];
function setJob(j){const o=S.job,n=JOBS[j].sk;if(o===j)return;if(o){const p=JOBS[o].sk;S.sk[n]=Math.max(1,S.sk[p]);S.sk[p]=0;S.sl=S.sl.map(v=>v===p?n:v)}else S.sk[n]=Math.max(1,S.sk[n]);if(!S.sl.includes(n))S.sl[0]=n;const c0=o?P.cds[JOBS[o].sk]:0;S.job=j;S.jq=1;for(const i of jAll())jConv(i,j);if(run.bought)jConv(run.bought,j);skSel=null;if(o)P.cds[JOBS[o].sk]=0;P.cds[n]=c0;if(rpgOn)cam.zoom=JRG()?1.16:1;wear();skillUI();jobUI();save()}
function jobFix(){if(S.job){for(const i of jAll())if(i&&i.s==='w'){const k=KW[i.m][3];if(S.job==='war'?k&&k!=='war':k!==S.job)jConv(i,S.job)}const n=JOBS[S.job].sk;if(!S.sk[n])S.sk[n]=1}else if(S.eq.w){const k=KW[S.eq.w.m][3];if(k&&k!=='war')jConv(S.eq.w,'war')}jobUI()}
const jobUI=()=>{document.body.dataset.job=S.job||''};
/* ---------- 고르기 화면 ---------- */
let jbSel=null,jbEnd=null;
function jobDraw(){const s=jbSel;$('jobC').innerHTML=Object.keys(JOBS).map(k=>{const J=JOBS[k];return`<button data-j="${k}" class="${s===k?'on':''}" style="--r:${J.c}" aria-pressed="${s===k}"><span class="jw">${icn(J.ic)}</span><b>${J.n[0]}</b><small>${J.t}</small></button>`}).join('');const J=s&&JOBS[s];$('jobD').innerHTML=J?`<p>${J.d}</p><p class="jl">${icS(J.sk)}<span><b>${SK[J.sk].n}</b><br>${SK[J.sk].d(Math.max(1,S.sk[S.job?JOBS[S.job].sk:J.sk]||1))}</span></p>${s===S.job?'':`<p class="jn">무기도 ${J.n[0]} 것으로 바뀌어요. 등급과 강화는 그대로예요</p>`}`:`<p>하나를 눌러 보세요. 언제든 공짜로 바꿀 수 있어요</p>`;$('jobG').disabled=!s||s===S.job;$('jobG').textContent=!s?'직업을 골라 주세요':s===S.job?'지금 직업이에요':`${josa(JOBS[s].n[0],'으로','로')} 정하기`;$('jobL').textContent=S.job?'닫기':'나중에 고르기'}
function openJob(end){if(ULT.on)return;jbSel=S.job;jbEnd=end||null;P.hold=false;guardOff();joyOff();if(rpgOn)paused=true;jobDraw();$('jobP').hidden=false}
function closeJob(){$('jobP').hidden=true;S.jq=1;if(rpgOn&&$('bagP').hidden&&$('menu').hidden)paused=false;save();const f=jbEnd;jbEnd=null;if(!$('bagP').hidden)drawBag();if(f)f()}
$('jobC').onclick=e=>{const b=e.target.closest('[data-j]');if(!b)return;audio();jbSel=b.dataset.j;sfx('item');jobDraw()};
$('jobG').onclick=()=>{if(!jbSel||jbSel===S.job)return;setJob(jbSel);sfx('level');const J=JOBS[S.job];closeJob();toast(`${josa(J.n[0],'이','가')} 됐어요! 새 스킬 ${SK[J.sk].n}`,'#ffe27a')};$('jobL').onclick=()=>{audio();const n=!S.job;closeJob();if(n)toast('가방의 스킬 탭에서 언제든 골라요','#ffe27a')};
const jobNeed=()=>!window.NOJOB&&!S.job&&S.lv>=JLV&&!S.jq;
const jobCard=()=>S.lv<JLV&&!S.job?`<div class="skr jc"><div><b>직업</b><p>${JLV}레벨이 되면 전사, 마법사, 궁수, 닌자 중에 고를 수 있어요</p></div></div>`:`<div class="skr jc" style="--r:${S.job?JOBS[S.job].c:'var(--tan)'}">${icn(S.job?JOBS[S.job].ic:25)}<div><b>${S.job?jName():'아직 직업이 없어요'}</b><p>${S.job?`${JOBS[S.job].d}${jTier()<2?`<br>${[15,30][jTier()]}레벨에 ${josa(JOBS[S.job].n[jTier()+1],'이','가')} 돼요`:''}`:'전사, 마법사, 궁수, 닌자 중에 골라요'}</p></div><button data-jb="1">${S.job?'바꾸기':'고르기'}</button></div>`;

/* ---------- 날아가는 것: 마법탄, 화살, 수리검, 돌멩이 ---------- */
const PJ=[],LNS=[];let PJM=null;const pjQ=new THREE.Quaternion(),pjE=new THREE.Euler(0,0,0,'YXZ'),pjM=new THREE.Matrix4(),pjV=V(0,0,0),pjS=V(1,1,1),pjC=new THREE.Color(),flatQ=new THREE.Quaternion();
// 지팡이마다 다른 탄 모양
const BLT={wand:['#58e08a',()=>[gem(.15,0,0,0,'#58e08a',[1,1,1.5],1)]],candy:['#ff7eb0',()=>[pt(tf(new THREE.SphereGeometry(.15,18,14),0,0,0),'#ff5a8a','gem'),...[0,1,2].map(i=>mv(ring_(.152,.022,'#ffffff','paint',1,{a:6,b:26}),0,0,0,0,i*1.047)),...[1,-1].map(s=>lat([[.02,0],[.09,.12],[.001,.11]],'#57d3b0','cloth',1,12)).map((p,i)=>mv(p,0,i?-.14:.14,0,i?Math.PI:0))]],star:['#ffd23f',()=>[ext(starS(.21,.10),.05,.03,'#ffdf55','gem')]],mush:['#ff7a4a',()=>[lat([[.001,.14],[.10,.11],[.16,.02],[.15,-.02],[.05,-.03]],'#e8503c','paint',1,20),lat([[.05,-.02],[.055,-.10],[.001,-.13]],'#fff3dd','paint',1,14),ball_(.035,.06,.10,.06,'#fff','paint'),ball_(.035,-.08,.08,.04,'#fff','paint'),ball_(.03,.0,.09,-.09,'#fff','paint')]],crystal:['#62d8ff',()=>[gem(.13,0,0,0,'#8ae8ff',[.8,.8,2.2],0),gem(.08,.12,.02,-.10,'#c6f5ff',[.8,.8,2],0),gem(.08,-.12,-.02,-.10,'#c6f5ff',[.8,.8,2],0)]],moon:['#b48cff',()=>[mv(ext(shp(s=>{s.absarc(0,0,.24,.70,5.58,false);s.absarc(.09,0,.19,5.28,1.0,true)}),.04,.025,'#ffe58a','gem'),0,0,0,1.5708),ball_(.09,.05,0,0,'#b79bff','gem')]]};
const glowT=canvasTex(64,64,x=>{const g=x.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.62)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}),
 tailT=canvasTex(64,128,x=>{for(let i=0;i<128;i++){const u=i/127,w=4+26*Math.pow(1-u,.8),g=x.createLinearGradient(32-w,0,32+w,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(255,255,255,${.95*Math.pow(1-u,1.1)})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,i,64,1.5)}});
function jobMesh(){if(PJM)return PJM;const M=(g,m,n,o=0)=>{const q=new THREE.InstancedMesh(g,m,n);q.count=0;q.frustumCulled=false;q.visible=false;q.renderOrder=o;q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);SC.add(q);return q},B=(t,o={})=>new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,...o}),pl=new THREE.PlaneGeometry(1,1),tg=new THREE.PlaneGeometry(1,1);tg.rotateX(-Math.PI/2);tg.translate(0,0,-.5);tg.rotateY(0);
  const sh=mergeG([...[0,1,2,3].map(i=>mv(bladeV(.30,u=>.075*Math.pow(1-u,.8)*(1+.4*Math.sin(u*3.1)),{pf:PL,t:.022,rows:12,y0:.04,cx:u=>.07*u,c:'#76879e',edge:'#f4f8ff'}),0,0,0,0,0,i*1.5708)),ring_(.062,.024,GOLD,'gold')]);sh.rotateX(-Math.PI/2);
  PJM={bolt:M(BLG('wand'),gMat({}),26),arrow:M(arwGeo('bow'),gMat({}),70),shuri:M(sh,gMat({}),26),glow:M(pl,B(glowT),30,6),tail:M(tg,B(tailT),60,5)};PJM.arrow.castShadow=PJM.shuri.castShadow=true;for(const k of['glow','tail'])PJM[k].setColorAt(0,pjC);
  // 땅 가르기 바위, 별똥별
  const rk=mergeG([[0,0,1.9,.50,0,0],[.50,.1,1.15,.34,0,-.42],[-.46,.05,1.25,.34,0,.44],[.05,-.42,1.0,.30,-.45,.1],[-.1,.45,1.05,.30,.48,0]].map(([x,z,h,r,a,b],i)=>{const g=new THREE.ConeGeometry(r,h,7,5);{const p=g.attributes.position;for(let j=0;j<p.count;j++){const y=p.getY(j)/h+.5,n=1+.34*(vn(p.getX(j)*4+i*3,p.getY(j)*3,p.getZ(j)*4)-.5)*(1-y);p.setXYZ(j,p.getX(j)*n,p.getY(j),p.getZ(j)*n)}}const q=g.toNonIndexed();q.computeVertexNormals();return pt(tf(tf(q,0,h*.5,0),x,-.08,z,a,0,b),['#a9845c','#8d6a48','#b8946a'][i%3],'stone')}));
  PJM.rock=M(rk,gMat({}),12);PJM.rock.castShadow=true;PJM.star=M(mergeG([ext(starS(.62,.30),.16,.09,'#ffdf55','gold'),gem(.14,0,0,.20,'#ff7ad0',[1,1,.6]),gem(.14,0,0,-.20,'#ff7ad0',[1,1,.6])]),gMat({}),9);PJM.beam=M((()=>{const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);return g})(),B((()=>{const t=canvasTex(64,128,x=>{for(let i=0;i<128;i++){const u=i/127,w=5+25*Math.pow(u,.8),g=x.createLinearGradient(32-w,0,32+w,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(255,255,255,${.95*u*u})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,i,64,1.5)}});return t})()),60,6);PJM.beam.setColorAt(0,pjC);return PJM}
const BLG_={},BLG=m=>BLG_[m]||(BLG_[m]=mergeG(BLT[m][1]()));
const RKS=[],MET=[],ARN=[];
function pjAdd(o){if(PJ.length>40)PJ.shift();PJ.push({t:0,l:1.1,hit:new Set(),pr:0,sp:0,r:.38,s:1,kb:2.5,ln:1,y:1.35,rot:Math.random()*6,...o})}
function pjBoom(q,m){const c=q.c;burstFx(q.x,q.y,q.z,1.1*q.s);if(q.sp){ringFx(q.x,q.z,q.sp+.5,c,.26);for(let i=0;i<5+q.s*3;i++)skEmit('flame',{x:q.x,y:q.y,z:q.z,vx:rr(4)*q.s,vy:rr(2.4)+1,vz:rr(4)*q.s,dr:4,l:.34,s0:.55*q.s,s1:.15,c});for(const n of foes(q.x,q.z,q.sp))if(n!==m&&!q.hit.has(n))hit(n,q.mul*.62,{pb:1,a:Math.atan2(n.x-q.x,n.z-q.z),kb:2,ln:1,sk:0,big:q.big});if(q.big){cam.shake=Math.max(cam.shake,.5);sfx('boom');puff(q.x,q.z,5,1.2);ringFx(q.x,q.z,q.sp*.7,'#ffffff',.24)}}}
function pjStep(dt){
  for(let i=PJ.length;i--;){const q=PJ[i];q.t+=dt;if(q.hm&&q.tg&&live(q.tg)){const a=Math.atan2(q.tg.x-q.x,q.tg.z-q.z);q.a+=cl(angd(a-q.a),-q.hm*dt,q.hm*dt)}const v=q.v;q.x+=Math.sin(q.a)*v*dt;q.z+=Math.cos(q.a)*v*dt;const ty=q.tg&&live(q.tg)?cl(q.tg.K.eye*q.tg.k*.8,.5,1.7):.95;q.y+=(ty-q.y)*damp(7,dt);q.rot+=dt*(q.k==='shuri'?26:q.k==='bolt'?7:0);
    let die_=q.t>q.l||Math.hypot(q.x,q.z)>(D.arena||40)+1.5;
    for(const m of RPG.M.slice()){if(q.hit.has(m)||!live(m)||Math.hypot(m.x-q.x,m.z-q.z)>m.r+q.r)continue;q.hit.add(m);hit(m,q.mul*Math.pow(.85,q.hit.size-1),{pb:1,fin:q.fin,a:q.a,kb:q.kb,ln:q.ln,big:q.big,stun:q.st,sk:0});if(q.sl&&live(m))m.slow=Math.max(m.slow,1.2);if(q.sp)pjBoom(q,m);if(q.hit.size>q.pr){die_=true;break}}
    if(!die_&&q.k==='bolt'&&Math.random()<dt*34)skEmit('flame',{x:q.x+rr(.08),y:q.y+rr(.08),z:q.z+rr(.08),vy:.3,l:.30,s0:.42*q.s,s1:.1,c:q.c});
    if(die_){if(!q.hit.size&&q.sp&&q.t>q.l)pjBoom(q,null);PJ.splice(i,1)}}
  for(let i=LNS.length;i--;){LNS[i].t+=dt;if(LNS[i].t>LNS[i].l)LNS.splice(i,1)}
  for(let i=RKS.length;i--;){RKS[i].t+=dt;if(RKS[i].t>1.15)RKS.splice(i,1)}
  for(let i=MET.length;i--;){const m=MET[i];m.t+=dt;if(m.t>=m.f&&!m.h){m.h=1;m.go()}if(m.t>m.f+.02)MET.splice(i,1)}
  for(let i=ARN.length;i--;){const a=ARN[i];a.t+=dt;if(a.t>a.f+.55)ARN.splice(i,1)}
  if(!PJM)return;const W=S.eq.w&&S.eq.w.m;
  const n={bolt:0,arrow:0,shuri:0,glow:0,tail:0,rock:0,star:0,beam:0},put=(k,x,y,z,qt,s,c)=>{const m=PJM[k];if(n[k]>=m.instanceMatrix.count)return;pjV.set(x,y,z);pjM.compose(pjV,qt,s);m.setMatrixAt(n[k],pjM);if(c)m.setColorAt(n[k],pjC.set(c));n[k]++};
  if(PJ.some(q=>q.k==='bolt')&&BLT[W]&&PJM.bolt.geometry!==BLG(W))PJM.bolt.geometry=BLG(W);if((PJ.length||ARN.length)&&S.job==='arch'){const g=arwGeo(W==='sling'&&!ARN.length?'stone':W==='sling'?'bow':W);if(PJM.arrow.geometry!==g)PJM.arrow.geometry=g}
  for(const q of PJ){const z=q.s*(q.k==='arrow'?1.7:q.k==='shuri'?1.35:1.3)*Math.min(1,q.t*14+.3);pjE.set(0,q.a,q.k==='bolt'?q.rot:0);if(q.k==='shuri')pjE.set(.12,q.rot,0);pjQ.setFromEuler(pjE);put(q.k,q.x,q.y,q.z,pjQ,pjS.setScalar(z));pjE.set(0,q.a,0);flatQ.setFromEuler(pjE);put('tail',q.x,q.y,q.z,flatQ,pjS.set((q.k==='arrow'?.46:.66)*q.s,1,(q.k==='arrow'?2.8:2.0)*q.s*Math.min(1,q.t*9)),q.c);if(q.k==='bolt'||q.big)put('glow',q.x,q.y,q.z,CAM.quaternion,pjS.setScalar(1.35*q.s*(1+.12*Math.sin(q.t*40))),q.c)}
  for(const l of LNS){const dx=l.x1-l.x0,dz=l.z1-l.z0,L=Math.hypot(dx,dz)||1;pjE.set(0,Math.atan2(dx,dz),0);flatQ.setFromEuler(pjE);put('tail',l.x1,1.0,l.z1,flatQ,pjS.set(1.1*(1-l.t/l.l),1,L*1.15),l.c)}
  for(const r of RKS){const u=r.t,h=Math.min(1,u*13)*(1+.16*Math.sin(Math.min(1,u*9)*Math.PI))*(1-ss(.8,1.15,u));pjE.set(0,r.a,0);pjQ.setFromEuler(pjE);put('rock',r.x,0,r.z,pjQ,pjS.set(r.s,Math.max(.01,h)*r.s,r.s))}
  for(const m of MET){const u=cl(m.t/m.f);if(m.t<0)continue;const y=.6+13*(1-u*u),x=m.x-4.2*(1-u*u),z=m.z-2*(1-u*u);pjE.set(u*5,u*9,0);pjQ.setFromEuler(pjE);put('star',x,y,z,pjQ,pjS.setScalar(m.s));pjV.set(-4.2,13,-2).normalize();pjQ.setFromUnitVectors(UPY,pjV);put('beam',x,y,z,pjQ,pjS.set(1.5*m.s,6*m.s,1),'#ffe27a');put('glow',x,y,z,CAM.quaternion,pjS.setScalar(2.6*m.s),'#ffd24a')}
  for(const a of ARN){if(a.t<0)continue;const u=cl(a.t/a.f),y=11*(1-u)+.34,k=a.t>a.f+.3?1-(a.t-a.f-.3)/.25:1;pjE.set(1.42,a.r,0);pjQ.setFromEuler(pjE);put('arrow',a.x-Math.sin(a.r)*.15*y,y,a.z-Math.cos(a.r)*.15*y,pjQ,pjS.setScalar(2.1*Math.max(.01,k)));if(u<1)put('beam',a.x-Math.sin(a.r)*.15*y,y,a.z-Math.cos(a.r)*.15*y,CAM.quaternion,pjS.set(.5,2.6,1),'#eaffb0')}
  for(const k in n){const m=PJM[k];m.count=n[k];m.visible=n[k]>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
function jobClear(){PJ.length=LNS.length=RKS.length=MET.length=ARN.length=0;if(PJM)for(const k in PJM){PJM[k].count=0;PJM[k].visible=false}D.bp=0;D.nx=D.ny=null;D.bdr=D.bar=0}

/* ---------- 평타: 마법사와 궁수는 쏘고, 닌자는 두 손으로 번갈아 ---------- */
const JD={mage:[0,.42,.42,.54,.62,.98],arch:[0,.40,.40,.54,.60,.98]},jCol=()=>{const w=S.eq.w,e=w&&w.el;return e?EL[e][1]:w&&w.up>2?UPC[w.up]==='#ffffff'?'#ffb8ff':UPC[w.up]:BLT[w&&w.m]?BLT[w.m][0]:'#fff0b0'};
function jobBegin(A,m){const k=A.k,n=+k[1];D.nx=D.ny=null;if(k[0]!=='a')return;A.m=m||null;if(JRG()){A.d=JD[S.job][n]/ST.hs;D.standW=1;D.standT=.6;A.sa=Math.random()<.5?-1:1;if(S.job==='arch')D.bdr=0}
  else if(S.job==='ninja'){D.standW=1;D.standT=.45;const g=m?Math.hypot(m.x-D.x,m.z-D.z)-m.r-1.5:0;A.lun=n<4?cl(g,0,4.2):0;if(A.lun>1)LNS.push({x0:D.x,z0:D.z,x1:D.x+Math.sin(A.yaw)*A.lun,z1:D.z+Math.cos(A.yaw)*A.lun,t:0,l:.28,c:'#9a8cff'})}}
function strafe(dt,sp){const I=P.in;if(!I||I.m<.1)return;const l=Math.hypot(I.x,I.z)||1;D.x+=I.x/l*sp*Math.min(1,I.m)*dt;D.z+=I.z/l*sp*Math.min(1,I.m)*dt}
function fan(n,w){return Array.from({length:n},(_,i)=>(i-(n-1)/2)*w)}
function jobAct(A,dt,u){
  const n=+A.k[1],T=atkT(),tr=wTr(),o={hy:0,by:0,lg:0,hx:0},e=x=>ss(0,1,x),mg=S.job==='mage',m=A.m&&live(A.m)?A.m:null,xn=(tr.nb||0)+(T>4?2:T>3?1:0);
  D.moveK=.01;D.standW=1;D.standT=.55;if(m){A.yaw=Math.atan2(m.x-D.x,m.z-D.z)}D.yaw+=angd(A.yaw-D.yaw)*damp(26,dt);if(n<5)strafe(dt,(mg?2.5:3.9)*ST.mv);
  const c=jCol(),sx=D.x+Math.sin(A.yaw)*1.25,sz=D.z+Math.cos(A.yaw)*1.25;
  if(mg){                                                    // 지팡이를 뒤로 젖혔다가 앞으로 겨누며 쏨
    const sh=(d,mul,x={})=>{const sp=tr.sp||1;pjAdd({k:'bolt',x:sx,z:sz,y:D.y+1.9,a:A.yaw+d,v:x.v||13.5,mul:mul,tg:m,hm:tr.hm||5,sp:(x.sp||1.25)*sp,c,l:1.05,pr:tr.pr||0,sl:tr.sl,...x,...(x.sp?{sp:x.sp*sp}:{})})};
    if(n<5){const f=n===4?.50:.44;D.wa=.10+.45*A.sa*Math.sin(Math.min(1,u/f)*Math.PI);D.wx=u<f?.35-1.15*e(u/f):-.80+1.85*e((u-f)/.16)-.45*e((u-.75)/.25);o.lg=u<f?-.12*e(u/f):.22*Math.sin(cl((u-f)/(1-f))*Math.PI);
      if(Math.random()<dt*40&&u<f)skEmit('flame',{x:sx+rr(.5),y:D.y+2.3+rr(.5),z:sz+rr(.5),vy:-.6,l:.22,s0:.34,s1:.08,c});
      if(!A.hit&&u>f+.05){A.hit=1;sfx('mcast',n);if(n===4)for(const d of fan(3+(T>4?2:0)+(tr.nb||0),.26))sh(d,.74,{kb:3,ln:2});else{sh(0,n===3?1.55:1.0,n===3?{s:1.4,sp:1.6,fin:atkN()===3,kb:5,ln:2}:{ln:T<2?1:2});for(let i=0;i<xn;i++)sh((i%2?-1:1)*(.24+.12*Math.floor(i/2)),tr.nb&&i<1?1:.42,{s:.75})}}}
    else{D.air=true;D.v=0;D.fly=1.0*Math.sin(Math.PI*cl(u/.9));D.wa=.05;D.wx=u<.56?.35-.75*e(u/.3):-.40+1.65*e((u-.56)/.12);o.hx=-.2;if(u<.56&&Math.random()<dt*70){const a=Math.random()*6.28,r=1.5;skEmit('flame',{x:D.x+Math.cos(a)*r,y:D.y+2.9+rr(.8),z:D.z+Math.sin(a)*r,vx:-Math.cos(a)*r*3.4,vz:-Math.sin(a)*r*3.4,l:.30,s0:.7,s1:.2,c})}
      if(!A.hit&&u>.62){A.hit=1;sfx('mbig');sh(0,3.1,{s:2.5,sp:2.5,v:11.5,fin:1,big:1,kb:8,st:.5,r:.7,ln:3,pr:0});for(let i=0;i<xn;i++)sh((i%2?-1:1)*(.34+.2*Math.floor(i/2)),.6,{s:1,ln:1});cam.shake=Math.max(cam.shake,.3)}if(u>.92){D.fly=null}}}
  else{                                                      // 시위를 당겼다가 놓음
    const sh=(d,mul,x={})=>pjAdd({k:'arrow',x:sx,z:sz,y:D.y+1.5,a:A.yaw+d,v:x.v||25,mul,tg:m,hm:tr.hm||2.4,c:S.eq.w&&(S.eq.w.el||S.eq.w.up>2)||tr.hm||tr.pr>2?c:'#fff3c8',l:.72,pr:2+(tr.pr||0),kb:2+(tr.kb||0),r:.44,...x}),f=n===5?.56:n===4?.48:.44;
    D.wa=0;D.wx=.35;D.bdr=u<f?e(u/(f*.85)):0;D.bar=u<f?Math.min(1,u*7):0;o.lg=u<f?-.10:.05;
    if(n<5){if(!A.hit&&u>f){A.hit=1;sfx('bow',n);if(n===4)for(const d of fan(4+(T>4?2:0)+(tr.nb||0),.15))sh(d,.64,{ln:1});else{sh(0,n===3?1.66:1.10,n===3?{pr:3+(tr.pr||0),fin:atkN()===3,kb:6,s:1.25,ln:2}:{ln:T<2?1:2});for(let i=0;i<xn;i++)sh((i%2?-1:1)*(.10+.09*Math.floor(i/2)),tr.nb&&i<1?1.1:.46,{s:.9})}}}
    else{const q=cl(u/.40);D.v=0;if(u<.40){D.air=true;D.fly=1.7*Math.sin(Math.PI*q);if(A.bx==null){A.bx=D.x;A.bz=D.z}const g=2.6*(1-(1-q)*(1-q));D.x=A.bx-Math.sin(A.yaw)*g;D.z=A.bz-Math.cos(A.yaw)*g}else if(D.air){D.fly=null;D.air=false;D.y=0;D.vy=0;for(const L of LEGS){neutral(L,L.p);L.down=true}puff(D.x,D.z,3,.8)}
      if(u>.2&&u<f&&Math.random()<dt*60)skEmit('flame',{x:sx+rr(1),y:1.5+rr(.8),z:sz+rr(1),vx:-Math.sin(A.yaw),vz:-Math.cos(A.yaw),l:.25,s0:.5,s1:.1,c});
      if(!A.hit&&u>f){A.hit=1;sfx('bbig');sh(0,3.6,{s:2.5,v:28,pr:9,fin:1,big:1,kb:9,st:.5,r:.95,ln:3,l:.9,c});for(let i=0;i<xn;i++)sh((i%2?-1:1)*(.16+.12*Math.floor(i/2)),.55,{s:1.1});cam.shake=Math.max(cam.shake,.45);ringFx(sx,sz,1.8,c,.24);o.lg=-.3}}}
  return o}
// 닌자의 첫째, 둘째 베기: 오른손, 왼손
function ninjaAct(A,dt,u,l){const s=A.k==='a1'?1:-1,e=x=>ss(0,1,x),w=u<.34?.3-1.25*e(u/.34):-.95+2.75*e((u-.34)/.30),r=.45+.25*Math.sin(u*3);D.standW=1;D.standT=.45;D.moveK=.3;D.wa=s*.35*Math.sin(u*Math.PI);if(s>0){D.nx=w;D.ny=r}else{D.ny=w;D.nx=r}if(A.lun>.3&&u<.36){D.v=A.lun/(.36*A.d);D.g=2}else if(A.lun>.3&&!A.hit)D.v=Math.min(D.v,2);
  if(!A.hit&&u>.46){A.hit=1;area(l+1.0,1.6,1,{kb:2.2,a:D.yaw-s*.5});atkFx(s*.7,1)}return{lg:.3*Math.sin(u*Math.PI),by:s*.35*Math.sin(u*Math.PI*1.2),hy:0,hx:0}}
function shuriFx(a,mul,s){const tr=wTr();pjAdd({k:'shuri',x:D.x+Math.sin(a)*1.1,z:D.z+Math.cos(a)*1.1,y:1.4,a,v:19,mul:mul*1.25,l:.62,pr:2+(tr.pr||0),s:(s>2?1.7:1.15)*(tr.bg||1),r:(s>2?.6:.42)*(tr.bg||1),kb:2,c:jCol()==='#fff0b0'?'#b9a8ff':jCol()})}
// 무기 특징을 평타에 얹기
const shadow=(m,mul)=>{if(Math.random()>.20+(wTr().sd||0))return;later(.085,()=>{if(!live(m))return;const y=Math.min(1.7,m.K.top*.55*m.k),q=SLASH[slI%SLASH.length];slashFx(m.x,y,m.z,Math.random()*6.28,1.5+m.r,.20);q.c.material.color.set('#7a5cff');hit(m,mul*.34,{pb:1,sh:1,kb:0,ln:1,sk:0})})};

/* ---------- 직업 전용 스킬 ---------- */
SK.push({n:'대지 가르기',k:'jwar',job:'war',mp:18,cd:9,d:l=>`땅을 내리쳐 바위 가시를 앞으로 길게 솟게 해요. 걸린 적은 ${pcs(2.7+l*.48)} 피해를 입고 떠올라요`},
  {n:'별똥별',k:'jmage',job:'mage',mp:26,cd:12,d:l=>`별똥별 ${4+Math.floor(l/2)}개를 떨어뜨려요. 하나마다 ${pcs(1.7+l*.30)} 피해. 같은 적은 세 번째부터 70%`},
  {n:'화살비',k:'jarch',job:'arch',mp:20,cd:11,d:l=>`한곳에 화살을 쏟아부어요. 1.5초 동안 열 번, 한 번에 ${pcs(.50+l*.09)} 피해를 주고 느리게 해요`},
  {n:'그림자 베기',k:'jninja',job:'ninja',mp:18,cd:10,d:l=>`그림자가 되어 적 ${4+Math.floor(l/3)}마리 사이를 번쩍이며 ${pcs(1.9+l*.34)}씩 베어요. 그동안 맞지 않아요`});
SK.forEach((s,i)=>{if(s.job)s.un=JLV});
Object.assign(ACTS,{jwar:.85,jmage:1.05,jarch:1.0,jninja:1.3});
Object.assign(SKA,{
  jwar(A,dt,u){D.moveK=.01;D.standW=u<.88?1:0;const e=x=>ss(0,1,x);D.wa=.05;D.wx=u<.40?.35-1.5*e(u/.34):-1.15+3.1*e((u-.40)/.13);
    if(!A.hit&&u>.50){A.hit=1;jobMesh();const l=S.sk[12],a=D.yaw,mul=2.7+l*.48,H=new Set(),x0=D.x,z0=D.z;sfx('quake');cam.shake=Math.max(cam.shake,.6);finFx(x0+Math.sin(a)*1.9,z0+Math.cos(a)*1.9);
      for(let i=0;i<7;i++)later(i*.055,()=>{const d=2.0+i*1.45,sx=x0+Math.sin(a)*d+rr(.25),sz=z0+Math.cos(a)*d+rr(.25),s=1.05+.13*i;if(Math.hypot(sx,sz)>(D.arena||40)+1)return;RKS.push({x:sx,z:sz,a:Math.random()*6.28,s,t:0});cam.shake=Math.max(cam.shake,.34);puff(sx,sz,2,1.2);if(i%2===0){sfx('slam');ringFx(sx,sz,1.9*s,'#ffcf7a',.28)}for(let j=0;j<4;j++)skEmit('rock',{x:sx+rr(.5),y:.3,z:sz+rr(.5),vx:rr(3.4),vy:4+Math.random()*4,vz:rr(3.4),g:17,l:.8,s0:.10+Math.random()*.13,s1:.08,vr:rr(9),c:pick(['#a9845c','#8d6a48','#ffb84a'])});
        for(const m of foes(sx,sz,1.15+.3*s))if(!H.has(m)){H.add(m);hit(m,mul,{sk:1,big:1,stun:.9,kb:3,a,ln:3});if(!m.boss&&live(m)){m.hv=m.K.heavy?4.5:8.2;m.sq=0}}})}
    return{lg:u<.42?-.35:.5*(1-e((u-.75)/.25)),hx:u<.42?-.1:.15}},
  jmage(A,dt,u){D.moveK=.01;D.standW=u<.9?1:0;D.wa=.06*Math.sin(A.t*20);D.wx=u<.25?.35-.75*ss(0,.25,u):-.40+.10*Math.sin(A.t*9);if(Math.random()<dt*50){const a=Math.random()*6.28;spawn('star',D.x+Math.cos(a)*1.2,.4,D.z+Math.sin(a)*1.2,0,3.4,0,.6,.3)}
    if(!A.hit&&u>.24){A.hit=1;jobMesh();const l=S.sk[13],N=4+Math.floor(l/2),L=foes(D.x,D.z,12),mul=1.7+l*.30,C=new Map(),x0=D.x+Math.sin(D.yaw)*4,z0=D.z+Math.cos(D.yaw)*4;sfx('mcast',4);ringFx(D.x,D.z,2.4,'#ffe27a',.5);
      for(let i=0;i<N;i++){const m=L.length?L[i%L.length]:null,x=(m?m.x:x0)+rr(m?.5:2),z=(m?m.z:z0)+rr(m?.5:2);later(.11*i,()=>{const q=m&&live(m),tx=q?m.x:x,tz=q?m.z:z;ringFx(tx,tz,1.9,'#ffd24a',.5,1);MET.push({x:tx,z:tz,t:0,f:.46,s:i===N-1?1.35:1,go(){const R=i===N-1?2.7:2.0;sfx(i===N-1?'boom':'slam');sfx('chime');cam.shake=Math.max(cam.shake,.42);finFx(tx,tz);ringFx(tx,tz,R+.4,'#ffe27a',.34);for(let j=0;j<9;j++)spawn('star',tx,.5,tz,rr(6),2+Math.random()*4,rr(6),.6,.38);for(const n of foes(tx,tz,R)){const c=C.get(n)||0;C.set(n,c+1);hit(n,mul*(c>1?.7:1),{sk:1,big:1,kb:4,stun:.35,a:Math.atan2(n.x-tx,n.z-tz),ln:2})}}})})}}
    return{hx:-.35,lg:-.08}},
  jarch(A,dt,u){D.moveK=.01;D.standW=u<.9?1:0;D.wx=.35;D.wa=0;D.bp=.95*ss(0,.2,u)*(1-ss(.8,1,u));const q=(u*3.4)%1,o=u<.85;D.bdr=o&&q<.55?q/.55:0;D.bar=o&&q<.55?1:0;const n=Math.floor(u*3.4);if(o&&q>.55&&n>=(A.sn||0)){A.sn=n+1;sfx('bow',2);for(let i=0;i<3;i++)skEmit('flame',{x:D.x+Math.sin(D.yaw)*.9+rr(.3),y:3,z:D.z+Math.cos(D.yaw)*.9+rr(.3),vy:22,l:.25,s0:.5,s1:.2,c:'#fff0b0'})}
    if(!A.hit&&u>.30){A.hit=1;jobMesh();const l=S.sk[14],m=foes(D.x,D.z,13)[0],x=m?m.x:D.x+Math.sin(D.yaw)*5,z=m?m.z:D.z+Math.cos(D.yaw)*5,R=3.5,mul=.50+l*.09;ringFx(x,z,R,'#9df07a',.5,1);for(let i=0;i<46;i++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*R;ARN.push({x:x+Math.cos(a)*r,z:z+Math.sin(a)*r,t:-.18-i*.032,f:.26,r:D.yaw})}
      let k=0;skAdd({step(dt){if(k<10&&this.t>.42+k*.15){k++;sfx('tick2');cam.shake=Math.max(cam.shake,.14);ringFx(x,z,R,'#9df07a',.22);for(let j=0;j<3;j++){const a=Math.random()*6.28,r=Math.random()*R;puff(x+Math.cos(a)*r,z+Math.sin(a)*r,1,.6)}for(const n of foes(x,z,R)){hit(n,mul*(k===10?2:1),k===10?{sk:1,big:1,kb:5,stun:.4,a:Math.atan2(n.x-x,n.z-z)}:{kb:.3,sk:1,so:1});n.slow=Math.max(n.slow,1.6)}}return k>=10}})}
    return{hx:-.35,lg:-.1}},
  jninja(A,dt,u){D.moveK=.01;D.v=0;P.inv=Math.max(P.inv,.35);const l=S.sk[15],mul=1.9+l*.34,G=.13;if(!A.a){A.a=1;jobMesh();A.x0=D.x;A.z0=D.z;A.L=[];A.N=4+Math.floor(l/3);A.d=.16+G*A.N+.34;puff(D.x,D.z,6,1.2);sfx('dash');for(let i=0;i<8;i++)skEmit('puff',{x:D.x+rr(.5),y:.6+Math.random(),z:D.z+rr(.5),vx:rr(2),vy:.6,vz:rr(2),l:.6,s0:1.1,s1:1.9,c:'#4a3d78'})}
    const n=Math.floor((A.t-.10)/G);D.standW=1;D.nx=-.6+2.2*(((A.t-.10)/G)%1);D.ny=1.3-1.9*(((A.t-.10)/G)%1);
    if(n>=A.hit&&n<A.N&&A.t>.10){A.hit=n+1;const F=foes(A.x0,A.z0,12),m=F.find(q=>!A.L.includes(q))||F[n%Math.max(1,F.length)];if(m){const c=A.L.filter(q=>q===m).length;A.L.push(m);const a=Math.random()*6.28,ox=D.x,oz=D.z,r=m.r+1.2;let x=m.x+Math.cos(a)*r,z=m.z+Math.sin(a)*r;const R=Math.hypot(x,z),B_=(D.arena||40)-.5;if(R>B_){x*=B_/R;z*=B_/R}bigMoveTo(x,z);D.yaw=A.yaw=Math.atan2(m.x-x,m.z-z);LNS.push({x0:ox,z0:oz,x1:x,z1:z,t:0,l:.34,c:'#8a6cff'});const y=Math.min(1.8,m.K.top*.5*m.k),q=SLASH[slI%SLASH.length];slashFx(m.x,y,m.z,rr(3),2.5+m.r*1.2,.24);q.c.material.color.set('#7a5cff');hit(m,mul*(c>1?.6:1),{sk:1,big:1,stun:.6,kb:1.5,ln:2,cr:n===A.N-1});sfx('swing',3);for(let i=0;i<4;i++)skEmit('puff',{x:x+rr(.4),y:.5+Math.random(),z:z+rr(.4),vy:.5,l:.4,s0:.9,s1:1.5,c:'#4a3d78'})}}
    if(A.t>.10+G*A.N&&!A.bk){A.bk=1;LNS.push({x0:D.x,z0:D.z,x1:A.x0,z1:A.z0,t:0,l:.3,c:'#8a6cff'});bigMoveTo(A.x0,A.z0);puff(D.x,D.z,5,1.1)}
    return{lg:.25,hx:0}}});
function bigMoveTo(x,z){const dx=x-D.x,dz=z-D.z,l=Math.hypot(dx,dz);if(l>.01)bigMove(l,Math.atan2(dx,dz))}
/* ---------- 소리 ---------- */
Object.assign(SFX,{
  mcast(n=1){if(gate('mcast',.05))return;const t=AC.currentTime,k=rv(.96,1.05)*(1+.09*(n-1));N(t,'bandpass',1200,5200,1.2,.26,.02,.12,.2);O(t,'triangle',620*k,1480*k,.26,.004,.14,.25);O(t+.03,'sine',1240*k,2480*k,.12,.004,.16,.4);kick(t,.30,220,80,.09)},
  mbig(){const t=AC.currentTime;duck(.4,.3);kick(t,.9,170,36,.34,.15);N(t,'bandpass',500,3800,.9,.5,.05,.3,.3);[523,784,1047,1568].forEach((f,i)=>O(t+i*.03,'sawtooth',f,f*1.5,.10,.01,.34,.4,{lp:3600}))},
  bow(n=1){if(gate('bow',.04))return;const t=AC.currentTime,k=rv(.94,1.07);O(t,'triangle',330*k,150*k,.42,.001,.10,.08);O(t,'sawtooth',660*k,300*k,.10,.001,.05,0,{lp:2400});N(t,'bandpass',3200,900,1.3,.55,.001,.05,.06);N(t+.02,'highpass',2600,7000,.8,.20,.01,.12,.1)},
  bbig(){const t=AC.currentTime;duck(.35,.2);O(t,'triangle',240,80,.6,.001,.22,.15);N(t,'bandpass',900,5200,.9,.7,.01,.22,.2);kick(t,.9,190,40,.26,.1);O(t,'sawtooth',180,60,.2,.001,.18,.1,{lp:1200})},
  shk(){if(gate('shk',.05))return;const t=AC.currentTime;for(let i=0;i<4;i++)N(t+i*.028,'bandpass',4200+i*300,2600,2.2,.20*(1-i*.18),.004,.022,.08);metal(t,.020,rv(2500,3000),.12,.1)},
  quake(){const t=AC.currentTime;duck(.7,.5);kick(t,1,150,24,.7,.2);N(t,'lowpass',2600,70,.8,1,.004,.8,.35);O(t,'sawtooth',70,30,.3,.01,.7,.1,{lp:400});rubble(t,18,.3)},
  chime(){if(gate('chime',.07))return;const t=AC.currentTime;[2093,2637,3136].forEach((f,i)=>O(t+i*.035,'triangle',f*rv(.99,1.01),0,.07,.001,.3,.5))}});
/* ========== 24. 산책 놀이: 울타리 넘기, 나무 오르기, 강아지 친구들 ========== */
function walkCtx(){                                         // 지금 점프를 누르면 할 수 있는 일
  if(state!=='play'||rpgOn||mode!=='free'||D.busy)return null;if(D.climb)return D.climb.ph==='perch'?{k:'off'}:{k:D.climb.ph==='off'?'jump':'wait'};if(D.air||D.crouch>0)return null;
  let b=null,bd=3.6;for(const T of TREE){const dx=T.x-D.x,dz=T.z-D.z,d=Math.hypot(dx,dz)-T.s;if(!T.far&&d<bd&&Math.abs(angd(Math.atan2(dx,dz)-D.yaw))<(d<1.9?1.8:1.1)){bd=d;b=T}}
  if(b)return{k:'climb',T:b};
  let h=null;FENCES.forEach((f,i)=>{const inn=D.reg===i;if(!inn&&D.reg!==-1)return;const x=D.x-f.x,z=D.z-f.z,g=Math.abs(Math.hypot(x,z)-f.R),a=Math.atan2(x,z)+(inn?0:Math.PI);if(g<5&&(!h||g<h.g)&&Math.abs(angd(a-D.yaw))<1.05)h={k:'hop',g,yaw:a,f,reg:inn?-1:i}});if(h)return h;
  return null}
function walkJump(){
  const c=walkCtx();if(!c)return false;if(c.k==='off'){climbOff(null);return true}if(c.k==='wait'||c.k==='jump')return true;
  if(c.k==='climb'){if(ball.held){ball.held=false;ball.state='rest'}climbStart(c.T);return true}
  // 꼭대기가 울타리 바로 위에 오도록 달리는 속도를 맞춤
  D.wantSit=false;D.crouch=.10;D.hop={yaw:c.yaw,v:cl(c.g/.60,3.0,8),reg:c.reg,f:c.f,t:0,x:1};D.v=Math.max(D.v,D.hop.v*.8);if(ball.held)ball.home.set(D.x+Math.sin(c.yaw)*7,0,D.z+Math.cos(c.yaw)*7);hopSay=true;return true}
let hopSay=false,ctxT=0,visited={};

/* ---------- 강아지 친구: 같은 뼈대를 견종마다 늘이고 줄여서 체형을 바꿈 ---------- */
// leg 다리 길이, len 몸통 길이, girth 몸통 굵기, head 머리, muz 주둥이 길이, mw 주둥이 굵기, neck 목 높이, S 전체 크기, eye 눈 크기
const BREED={
  poodle:{leg:1,len:1,girth:1,head:1,muz:1,mw:1,neck:0,S:1,eye:1,fl:1,ear:{f:[1,1,1]},tail:[0,0,0],pom:1},
  shiba:{leg:.98,len:1.02,girth:1.06,head:.98,muz:1.15,mw:1.05,neck:0,S:1,eye:.85,fl:.45,ear:{p:[.17,.27]},tail:[.45,.95,1.0],pom:.95,fur:{tail:.19,pom:.18}},
  corgi:{leg:.50,len:1.30,girth:1.10,head:.98,muz:1.25,mw:.95,neck:0,S:1.02,eye:.95,fl:.55,ear:{p:[.18,.38]},tail:[0,0,0],stub:.35,pom:1,fur:{rump:.16,bust:.17}},
  dachs:{leg:.42,len:1.55,girth:.86,head:.86,muz:1.75,mw:.80,neck:.02,S:.92,eye:.95,fl:.16,ear:{f:[1.0,1.18,1.12]},tail:[-.95,-.15,.1],pom:.5},
  husky:{leg:1.10,len:1.10,girth:1.12,head:.98,muz:1.45,mw:1.0,neck:.03,S:1.22,eye:.80,fl:.55,ear:{p:[.15,.32]},tail:[.30,.80,.90],pom:1.05,fur:{tail:.24,pom:.24,bust:.18}},
  golden:{leg:1.05,len:1.14,girth:1.14,head:1.02,muz:1.55,mw:1.12,neck:.02,S:1.26,eye:.80,fl:.75,ear:{f:[1,.92,1.05]},tail:[-.95,-.25,.35],pom:.95,fur:{tail:.26,pom:.24,bust:.21,head:.06,thigh:.17}},
  dalma:{leg:1.14,len:1.12,girth:1.0,head:.92,muz:1.6,mw:1.02,neck:.05,S:1.20,eye:.82,fl:.13,ear:{f:[.95,.80,.95]},tail:[-.65,.1,.35],pom:.45},
  chi:{leg:.92,len:.96,girth:.84,head:1.18,muz:.95,mw:.80,neck:0,S:.64,eye:1.35,fl:.20,ear:{p:[.23,.42,.30]},tail:[.2,.4,.3],pom:.5}};
const P2=(a,b,x)=>ss(a,b,x);
const eyeD=(p,dx,dy,dz=0)=>Math.min(...[1,-1].map(s=>dd(p,[EYE[s].p[0]+s*dx,EYE[s].p[1]+dy,EYE[s].p[2]+dz])));
const belly=(p,g,t)=>Math.max(t==='body'||t==='rump'?P2(-.1,-.6,g[1]):0,t==='bust'||t==='neck'?P2(.1,.6,g[2])*P2(1.75,1.5,p[1]):0,t==='paw'?1:0);
const COAT={                                                // 색 무늬: (점, 법선, 부위, 머리 기준 좌표) -> [속색, 겉색]
  choco:(p,g,t,l)=>{const k=t==='muzzle'?.55*P2(.1,-.1,l[1]+.2):t==='paw'?.5:t==='bust'?.35*P2(.2,.8,g[2]):0;return['#a8693c','#6d3d1f','#c98d58',k]},
  black:(p,g,t,l)=>{const k=t==='muzzle'?.55*P2(.1,-.1,l[1]+.2):t==='paw'?.5:t==='bust'?.35*P2(.2,.8,g[2]):0;return['#4c4543','#1b1716','#6b625e',k]},
  shiba:(p,g,t,l)=>{let k=t==='muzzle'?P2(.02,-.10,l[1]+.16):t==='head'?P2(-.12,-.26,l[1])*P2(-.1,.1,l[2]):belly(p,g,t);if(t==='leg')k=Math.max(k,P2(.55,.30,p[1]));if(t==='tail'||t==='pom')k=.6*P2(0,-.6,g[2]);k=Math.max(k,1-P2(.03,.065,eyeD(p,-.035,.13)));return['#e39a4c','#b86a26','#fff4e2',k]},
  corgi:(p,g,t,l)=>{let k=t==='muzzle'?1:t==='head'?Math.max(P2(-.12,-.24,l[1])*P2(-.1,.1,l[2]),P2(.075,.035,Math.abs(l[0]))*P2(.0,.12,l[2])):belly(p,g,t);if(t==='neck')k=Math.max(k,.9);if(t==='leg')k=Math.max(k,P2(1.0,.70,p[1]));if(t==='bust')k=Math.max(k,P2(.42,.55,p[2]));return['#e8954a','#b5662a','#fffaf0',k]},
  dachs:(p,g,t,l)=>{let k=t==='muzzle'?P2(.10,-.04,l[1]+.20):t==='paw'?1:t==='leg'?P2(.55,.35,p[1]):t==='bust'?P2(.5,.8,g[2])*P2(1.42,1.30,p[1])*P2(.04,.10,Math.abs(p[0])):0;k=Math.max(k,1-P2(.025,.055,eyeD(p,-.03,.11)));return['#5a3322','#331a10','#c8803e',k]},
  husky:(p,g,t,l)=>{let k=t==='muzzle'?1:t==='head'?Math.max(P2(-.02,-.14,l[1]),1-P2(.06,.13,eyeD(p,-.03,.07)),P2(.05,.02,Math.abs(l[0]))*P2(.0,.1,l[2])*.9)*P2(-.05,.08,l[2]):belly(p,g,t);if(t==='leg'||t==='thigh')k=Math.max(k,P2(1.15,.85,p[1]));if(t==='neck'||t==='bust')k=Math.max(k,P2(.0,.4,g[2]));if(t==='tail'||t==='pom')k=.8*P2(.1,-.5,g[2]);return['#7d8694','#4a525e','#ffffff',k]},
  golden:(p,g,t,l)=>{const k=t==='muzzle'?.55:t==='ear'?-.35:Math.max(.75*belly(p,g,t),t==='tail'||t==='pom'?.4:0);return k<0?['#c98a3e','#9a6124','#c98a3e',0]:['#e3ae62','#b97a35','#fbe6c0',k]},
  dalma:(p,g,t,l)=>{const f=t==='head'||t==='muzzle'?6.8:4.1,c=p.map(v=>v*f),b=c.map(Math.floor);let m=9;for(let i=0;i<27;i++){const q=[b[0]+i%3-1,b[1]+(i/3|0)%3-1,b[2]+(i/9|0)-1],h=n=>{const s=Math.sin(q[0]*127.1+q[1]*311.7+q[2]*74.7+n*91.3)*43758.5453;return s-Math.floor(s)};if(h(4)<.34)continue;m=Math.min(m,Math.hypot(q[0]+h(1)-c[0],q[1]+h(2)-c[1],q[2]+h(3)-c[2])-(.15+.16*h(5)))}
    const e=t==='ear'?.9:1-P2(.0,.16,m);return['#fbfaf7','#e9e4dc','#262024',e]},
  chi:(p,g,t,l)=>{let k=t==='muzzle'?.75*P2(.1,-.1,l[1]+.2):.8*belly(p,g,t);k=Math.max(k,.8*(1-P2(.02,.05,eyeD(p,-.03,.11))));return['#d9a566','#b27c40','#fff1dc',k]}};
const FSPEC=[                                               // reg: 0 공원, -1 들판, 1 강아지 마을, 2 놀이터
  {n:'초코',k:'푸들',b:'poodle',c:'choco',ga:'가',rang:'랑',at:[7,13],reg:0,pitch:1.12,neck:'heart'},
  {n:'콩이',k:'치와와',b:'chi',c:'chi',ga:'가',rang:'랑',at:[-15,-15],reg:0,pitch:1.65,neck:'bell',prickC:'#d9a566'},
  {n:'보리',k:'시바견',b:'shiba',c:'shiba',ga:'가',rang:'랑',at:[6,39],reg:-1,pitch:.80,neck:'star',prickC:'#e39a4c'},
  {n:'식빵',k:'웰시코기',b:'corgi',c:'corgi',ga:'이',rang:'이랑',at:[88,24],reg:1,pitch:.95,neck:'bone',prickC:'#e8954a'},
  {n:'까미',k:'푸들',b:'poodle',c:'black',ga:'가',rang:'랑',at:[74,14],reg:1,pitch:.90,neck:'bell'},
  {n:'소시지',k:'닥스훈트',b:'dachs',c:'dachs',ga:'가',rang:'랑',at:[78,28],reg:1,pitch:1.05,neck:'heart'},
  {n:'점박이',k:'달마시안',b:'dalma',c:'dalma',ga:'가',rang:'랑',at:[-72,24],reg:2,pitch:.62,neck:'heart'},
  {n:'눈송이',k:'허스키',b:'husky',c:'husky',ga:'가',rang:'랑',at:[-86,36],reg:2,pitch:.52,neck:'gem',prickC:'#6d7683',eyeC:'#7cc4f2'},
  {n:'호두',k:'골든 리트리버',b:'golden',c:'golden',ga:'가',rang:'랑',at:[-4,66],reg:-1,pitch:.50,neck:'bone'}];
function breedWarp(b){                                      // 푸들 기준 자세의 점 -> 견종 자세의 점 (wh 머리 쪽 비중, wb 몸통 비중)
  const YB=1.12,kl=(b.leg*YB-.2)/(YB-.2);
  const f=(p,wh,wb)=>{let[x,y,z]=p;
    if(wh>0){let a=x-HC[0],e=y-HC[1],c=z-HC[2];const m=P2(.10,.24,c)*P2(.05,-.08,e),w=1+(b.mw-1)*m;a*=w;e=-.24*m+(e+.24*m-0)*(1+(w-1));if(c>.10)c=.10+(c-.10)*b.muz;const X=HC[0]+a*b.head,Y=HC[1]+e*b.head+b.neck,Z=HC[2]+c*b.head+b.neck*.4;x+=(X-x)*wh;y+=(Y-y)*wh;z+=(Z-z)*wh}
    if(wb>0){x*=1+(b.girth-1)*wb;y=y+(1.38+(y-1.38)*b.girth-y)*wb}
    const L=b.len-1;z=(z<-.55?z:z<.35?-.55+(z+.55)*b.len:z+.9*L)-.45*L;
    y=y<.2?y:y<YB?.2+(y-.2)*kl:y+YB*(b.leg-1);return[x*b.S,y*b.S,z*b.S]};
  return{f,hs:b.head*b.S,eyeK:b.eye}}
const FR=[];const ctxGet=()=>({DOG,B,furU,LEGS,D,earV,LAG,LIDS,MOUTH,furGeo}),ctxSet=c=>{({DOG,B,furU,LEGS,D,earV,LAG,LIDS,MOUTH,furGeo}=c)};
const loveS=store.get('love',{});
function asFriend(f,fn){const me=ctxGet();ctxSet(f.c);guest=true;try{fn()}finally{guest=false;ctxSet(me)}}
let BG=null;
function makeFriend(s){
  if(!BG)BG=bodyGeo(.082);
  const G=BG,n=G.P.length,b=BREED[s.b],W=breedWarp(b),Bs=BONES,at=(a,k)=>new THREE.BufferAttribute(a,k);W.eye=s.eyeC;
  const f={s,b,st:'wander',t:1+Math.random()*3,cd:2,tx:s.at[0],tz:s.at[1],go:false,love:cl(loveS[s.n]|0,0,5),near:9,seen:0};
  const si=G.base.attributes.skinIndex.array,sw=G.base.attributes.skinWeight.array,HB=new Set(['head','earL','earR'].map(q=>BN.indexOf(q))),NB_=BN.indexOf('neck'),TB=new Set(['pelvis','waist','chest'].map(q=>BN.indexOf(q)));
  const pos=new Float32Array(n*3),T=new Float32Array(n*3),R_=new Float32Array(n*3),F=G.fur.attributes.aFur.array.slice(),cache={},C_=h=>cache[h]||(cache[h]=rgb(h));
  for(let i=0;i<n;i++){const p=G.P[i],g=[G.nor[3*i],G.nor[3*i+1],G.nor[3*i+2]],t=G.tags[i],l=[p[0]-HC[0],p[1]-HC[1],p[2]-HC[2]];let wh=0,wb=0;
    for(let k=0;k<4;k++){const q=si[4*i+k],w=sw[4*i+k];if(HB.has(q))wh+=w;if(TB.has(q))wb+=w}
    pos.set(W.f(p,wh,wb),3*i);
    const[c1,c2,c3,k]=COAT[s.c](p,g,t,l),v=.92+.16*Math.abs(Math.sin(i*12.9898)*43758.5%1),a=mix(C_(c1),C_(c3),k),r=mix(C_(c2),C_(c3),k*.92);for(let c=0;c<3;c++){T[3*i+c]=a[c]*v;R_[3*i+c]=r[c]}
    if(F[4*i]>.004){if(b.fur&&b.fur[t]!=null)F[4*i]=b.fur[t]/b.fl*.75+F[4*i]*.25;if(t==='ear'&&b.ear.p){F[4*i]=.02;F[4*i+1]=1}}}
  const base=new THREE.BufferGeometry();base.setIndex(G.base.index);base.setAttribute('position',at(pos,3));base.setAttribute('skinIndex',G.base.attributes.skinIndex);base.setAttribute('skinWeight',G.base.attributes.skinWeight);base.computeVertexNormals();
  const g=new THREE.InstancedBufferGeometry();g.setIndex(G.fur.index);for(const k in G.fur.attributes)g.setAttribute(k,G.fur.attributes[k]);for(const k of['position','normal'])g.setAttribute(k,base.attributes[k]);g.setAttribute('aTip',at(T,3));g.setAttribute('aRoot',at(R_,3));g.setAttribute('aFur',at(F,4));
  const u={};for(const k in furU){const v=furU[k].value;u[k]=['uSun','uSunC','uSky','uGnd','tS','tC'].includes(k)?furU[k]:{value:Array.isArray(v)?v.map(q=>q.clone()):v&&v.clone?v.clone():v}}u.uLenMul.value=b.fl*b.S;u.uCloth.value=0;u.uTouch.value.set(0,0,0,0);
  // 뼈 자리도 같은 규칙으로 옮김
  const nb={};for(const k in Bs){const h=k==='head'||k.startsWith('ear')?1:0;nb[k]={p:Bs[k].p,a:W.f(Bs[k].a,h,0),b:W.f(Bs[k].b,h,0)}}
  WARP=W;BONES=nb;
  try{
    f.c={DOG:new THREE.Group(),B:{},furU:u,LEGS:mkLegs(),D:mkDog(),earV:{L:[0,0],R:[0,0]},LAG:mkLag(),LIDS:[],MOUTH:null,furGeo:null};SC.add(f.c.DOG);
    asFriend(f,()=>{assemble({base,fur:g});f.c=ctxGet();
      const o=mkNeck({m:s.neck}),np=W.f([0,1.63,.71],0,.0);o.position.set(0,np[1]-BONES.neck.a[1],np[2]-BONES.neck.a[2]);o.rotation.x=-.95;o.scale.setScalar(b.S*(.64+.24*Math.min(1,b.fl)));B.neck.add(o);
      if(b.ear.p){const[er,eh,tw]=b.ear.p,hs=W.hs;for(const q of['L','R']){const e=B['ear'+q];e.scale.setScalar(.02);e.position.x+=(q==='L'?1:-1)*.052*hs;e.position.y-=.04*hs}
        for(const q of[1,-1]){const pr=(r,h,d)=>{const L=[];for(let i=0;i<=10;i++){const u=i/10;L.push(new THREE.Vector2(r*Math.pow(1-u,.62)*(1+.35*u*(1-u)),h*u))}const e=new THREE.LatheGeometry(L,20);e.scale(1,1,d);return e};
          const a=pr(er,eh,.42),c=pr(er*.68,eh*.78,.30);c.translate(0,eh*.04,er*.20);const e=new THREE.Mesh(merge([[a,s.prickC],[c,'#f3cdbd']]),new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#2a1a10'})),p=W.f(H(q*.215,.215,-.05),1,0);e.scale.setScalar(hs);e.position.set(p[0]-BONES.head.a[0],p[1]-BONES.head.a[1],p[2]-BONES.head.a[2]);e.rotation.set(-.12,q*.30,-q*(tw||.20));B.head.add(e)}}
      else for(const q of['L','R'])B['ear'+q].scale.set(...b.ear.f);
      if(b.stub)B.tail1.scale.setScalar(b.stub);B.tail3.scale.setScalar(b.pom);
      Object.assign(D,{tailUp:b.tail[0],t2:b.tail[1],t3:b.tail[2],kh:BONES.pelvis.a[1]/Bs.pelvis.a[1],sp:Math.min(1,BONES.pelvis.a[1]/Bs.pelvis.a[1]/(b.len*b.S)),x:s.at[0],z:s.at[1],reg:s.reg,yaw:Math.random()*6,wantSit:false});
      for(const L of LEGS)neutral(L,L.p);f.D=D;DOG.visible=false;{const q=new THREE.Mesh(new THREE.PlaneGeometry(1.7,3.1),new THREE.MeshBasicMaterial({map:shadowT,transparent:true,depthWrite:false,opacity:.95}));q.rotation.x=-Math.PI/2;q.position.set(-.25*b.S,.045,-.12*b.S);q.scale.set(b.S,b.S*b.len,1);DOG.add(q)}f.hy=D.hy=BONES.head.a[1]+.15*b.S;D.sl=BONES.neck.a[2]/Bs.neck.a[2];f.nz=W.f(NOSE,1,0)[2]});
  }finally{WARP=null;BONES=Bs}
  FR.push(f);return f}
function friendsInit(){for(const T of TREE)T.far=Math.hypot(T.x+Math.sin(T.branch)*PERCH*T.s,T.z+Math.cos(T.branch)*PERCH*T.s)>OUTR-.5;for(const s of FSPEC)makeFriend(s)}
const barkF=f=>{const d=f.D;if(d.bark>1.6){d.bark=0;d.barks=0}};let curF=null;
function friendBark(n){if(curF){const v=cl(1.15-curF.near/20,.12,1);sfx('bark',n,curF.s.pitch,v)}}
const fSay=(f,t)=>{if(T0-f.seen>1.5){f.seen=T0;say(t)}};
function loveUp(f){if(f.love<5&&T0>(f.lv||0)){f.lv=T0+14;f.love++;loveS[f.s.n]=f.love;store.set('love',loveS);fSay(f,f.love===5?`${f.s.n}${f.s.rang} 단짝이 됐어요!`:`${f.s.n}${f.s.rang} 친해졌어요`)}}
const heartAtF=d=>spawn('heart',d.x+Math.sin(d.yaw)*.9+rr(.5),(d.hy||1.99)+.7+rr(.2),d.z+Math.cos(d.yaw)*.9+rr(.5),0,.9,0,1.3,.42);
const okSpot=(f,x,z)=>{const F=FENCES[f.s.reg];return(F?Math.hypot(x-F.x,z-F.z)<F.R-3:Math.hypot(x,z)<OUTR-2&&FENCES.every(q=>Math.hypot(x-q.x,z-q.z)>q.R+2.4))&&(f.s.b==='golden'||waterDep(x,z)<.05)&&!HIT.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+1.3)};
// 길에 나무가 있으면 옆으로 돌아가기
const steer=(d,x,z,m)=>{const l=Math.hypot(x,z)||1;let ux=x/l,uz=z/l,bt=Math.min(l,6),b=null;for(const h of HIT){const hx=h.x-d.x,hz=h.z-d.z,t=hx*ux+hz*uz,q=hx*uz-hz*ux;if(t>-.3&&t<bt+h.r&&Math.abs(q)<h.r+.95&&Math.hypot(hx,hz)-h.r<bt){bt=Math.hypot(hx,hz)-h.r;b=[hx,hz,q,h.r]}}
  if(b){const D0=Math.hypot(b[0],b[1]),a=Math.atan2(b[0],b[1])+(b[2]>0?-1:1)*Math.asin(cl((b[3]+1.15)/D0,-1,.999));ux=Math.sin(a);uz=Math.cos(a)}return{x:ux,z:uz,m}};
const slot=f=>{const L=FR.filter(o=>o.D.reg===D.reg&&['come','greet'].includes(o.st));return[0,.95,-.95][Math.max(0,L.indexOf(f))]};
function think(f,dt){                                       // 친구의 마음: 어슬렁 -> 인사 -> 놀자! -> 잡기 놀이 -> 쉬기
  const d=f.D,dx=D.x-d.x,dz=D.z-d.z,q=Math.hypot(dx,dz),ang=Math.atan2(dx,dz),nz=f.nz-1.45,same=D.reg===f.s.reg&&!D.climb&&!D.hop,stop={x:0,z:0,m:0},to=(x,z,m)=>steer(d,x-d.x,z-d.z,m),face=k=>{d.yaw+=angd(ang-d.yaw)*damp(k,dt)};
  f.near=q;f.t-=dt;f.cd-=dt;d.bowW=0;d.headX*=1-damp(8,dt);d.watch=q<11?{x:D.x+Math.sin(D.yaw)*.9,y:D.y+D.gy+1.9,z:D.z+Math.cos(D.yaw)*.9}:null;d.moveK=.88;
  if(f.st==='wander'){
    if(same&&q<9&&f.cd<=0&&!D.busy){f.st='come';f.t=9;d.wantSit=false;d.happy=3;barkF(f);fSay(f,`${f.s.n}${f.s.ga} 달려와요!`);return stop}
    if(!same&&q<12){if(D.climb&&q<9&&f.t<=0){f.t=4+Math.random()*3;barkF(f)}if(q<9){d.happy=Math.max(d.happy,.5);f.go=false;if(d.v<.3)face(3);return stop}}
    if(f.go){if(Math.hypot(f.tx-d.x,f.tz-d.z)<1||f.t<=0){f.go=false;f.t=1.5+Math.random()*4;if(Math.random()<.35)d.wantSit=true;return stop}return to(f.tx,f.tz,Math.random()<.002?.9:.42)}
    if(!d.wantSit&&f.t>.6)d.headX+=(.42-d.headX)*damp(3,dt);                        // 풀 냄새 맡기
    if(f.t<=0&&T0>SNS.liveAt&&q<28&&d.sit<.1&&d.v<.3&&waterDep(d.x,d.z)<.05&&(SNS.last!==f||T0>SNS.liveAt+50)){SNS.liveAt=T0+70+Math.random()*60;f.st='mark';f.t=9;d.wantSit=false;Object.assign(d,{busy:'pee',bt:0,stage:0,ps:Math.random()<.5?1:-1});return stop}
    if(f.t<=0){d.wantSit=false;for(let i=0;i<14;i++){const a=Math.random()*6.28,r=4+Math.random()*8,x=f.s.at[0]*.5+d.x*.5+Math.cos(a)*r,z=f.s.at[1]*.5+d.z*.5+Math.sin(a)*r;if(okSpot(f,x,z)){f.tx=x;f.tz=z;f.go=true;f.t=8;break}}}
    return stop}
  if(f.st==='mark'){if(d.busy&&!f.c.DOG.visible&&(d.bt+=dt)>PEE)d.busy=null;   // 화면 밖에서는 자세 계산을 쉬므로 시간만 흘려 보냄
    if(!d.busy){f.st='wander';f.t=1.5;friendMark(f)}else if(f.t<=0){d.busy=null;f.st='wander'}else if(d.bt>.8&&d.bt<2.6&&Math.random()<dt*26){const c=Math.cos(d.yaw),s=Math.sin(d.yaw),k=d.ps*.5*(d.hy||2)/2;spawn('drop',d.x-s*.5+c*k,.75*(d.kh||1),d.z-c*.5-s*k,c*d.ps*1.1+rr(.2),.5,-s*d.ps*1.1+rr(.2),.38,.10)}return stop}
  if(f.st==='come'){if(!same||f.t<=0){f.st='wander';f.cd=4;f.t=1;return stop}const sl=slot(f),gx=D.x+Math.sin(D.yaw)*1.0+Math.sin(D.yaw+sl)*(2.15+nz),gz=D.z+Math.cos(D.yaw)*1.0+Math.cos(D.yaw+sl)*(2.15+nz),g=Math.hypot(gx-d.x,gz-d.z);if(D.v<2.2&&(g<.6||(q<3.2+nz&&f.t<5))){f.st='greet';f.t=3;f.h=0;return stop}
    const behind=Math.abs(angd(Math.atan2(d.x-D.x,d.z-D.z)-D.yaw))>1.4;if(behind&&q<4){const s=Math.sign(angd(Math.atan2(d.x-D.x,d.z-D.z)-D.yaw))||1,a=D.yaw+s*1.45;return to(D.x+Math.sin(a)*3,D.z+Math.cos(a)*3,.75)}return to(gx,gz,g>4?.95:.6)}
  if(f.st==='greet'){face(7);d.happy=1;const u=3-f.t;d.headX+=(.20+.07*Math.sin(T0*9)-d.headX)*damp(9,dt);
    if(D.v<.4&&!D.act){D.greet=.3;D.greetY=cl((1.9-f.hy)*.45,-.25,.35);D.happy=Math.max(D.happy,.6);if(q>3.15+nz&&q<4.4+nz)return{x:dx,z:dz,m:.25}}
    if(u>.7&&!f.h){f.h=1;sfx('sniff')}if(u>1.7&&f.h===1){f.h=2;sfx('sniff');for(let i=0;i<3;i++){heartAtF(d);heart()}loveUp(f)}
    if(f.t<=0||q>5.5){f.st='bow';f.t=1.25;barkF(f)}return stop}
  if(f.st==='bow'){face(6);d.happy=1;d.bowW=1;if(f.t<=0){f.st='run';f.t=f.play>0?f.play:15;f.play=0;f.nt=0;f.got=f.got||0;fSay(f,`${f.s.n} 잡기 놀이!`)}return stop}
  if(f.st==='run'){
    d.happy=1;if(f.t<=0||!same||q>19){f.st='rest';f.t=5;f.got=0;return stop}
    if(q<2.7+nz*.7&&f.t<14&&D.v>1){f.got=(f.got||0)+1;f.play=f.t;f.st='bow';f.t=1.1;D.happy=3;sfx('bone',false);fSay(f,`잡았다! ${f.got}번`);for(let i=0;i<2;i++){heartAtF(d);heart()}if(f.got===3)loveUp(f);barkF(f);return stop}
    if(q>9){face(4);if(d.bark>2.5)barkF(f);return stop}                             // 멀어지면 기다려 줌
    f.nt-=dt;if(f.nt<=0||Math.hypot(f.tx-d.x,f.tz-d.z)<1.6){f.nt=1.3;let bs=-1e9;for(let i=0;i<14;i++){const a=d.yaw+rr(4.4),r=5+Math.random()*4,x=d.x+Math.sin(a)*r,z=d.z+Math.cos(a)*r;if(!okSpot(f,x,z))continue;const s=Math.hypot(x-D.x,z-D.z)-Math.abs(angd(a-d.yaw))*1.6-Math.max(0,Math.hypot(x-f.s.at[0],z-f.s.at[1])-14)*.5;if(s>bs){bs=s;f.tx=x;f.tz=z}}}
    return to(f.tx,f.tz,q<5?1:.7)}
  if(f.st==='rest'){d.wantSit=true;if(q<9&&d.v<.3&&d.sit<.5)face(4);if(f.t<=0){f.st='wander';f.cd=16;f.t=2;d.wantSit=false}return stop}
  return stop}
const SEP=[[1.12],[.25],[-.72]];
function sepDogs(a,b,k){                                    // 몸통 원 두 개씩으로 서로 밀어내기
  if(a.reg!==b.reg||a.gy>.5||b.gy>.5||a.y>1.2)return;const kb=(b.kh||1)*.6+.4;for(const[p]of SEP)for(const[r0]of SEP){const r=r0*(b.sl||1),x=b.x+Math.sin(b.yaw)*r-a.x-Math.sin(a.yaw)*p,z=b.z+Math.cos(b.yaw)*r-a.z-Math.cos(a.yaw)*p,q=Math.hypot(x,z)||.01,w=.47+.47*kb;if(q<w){const f=(w-q)/q;b.x+=x*f*k;b.z+=z*f*k;a.x-=x*f*(1-k);a.z-=z*f*(1-k)}}}
function walkStep(dt){
  const on=state==='play'&&mode==='free'&&!rpgOn;worldStep(dt,on);let nf=null;
  D.greet=Math.max(0,(D.greet||0)-dt);if(!rpgOn){const g=D.greet>0?.17+(D.greetY||0)+.06*Math.sin(T0*8+1):0;D.headX+=(g-D.headX)*damp(7,dt)}
  const jl=on?walkCtx():null,lb=jl?{climb:'오르기',hop:'넘기',off:'내리기',wait:'오르기',jump:'점프'}[jl.k]:'점프';if($('jL').textContent!==lb){$('jL').textContent=lb;$('jL').parentNode.classList.toggle('flip',lb==='내리기')}
  if(D.hop===null&&hopSay&&!D.air&&D.crouch<=0){hopSay=false;const n=D.reg<0?'들판':FENCES[D.reg].n;say(D.reg===0?'공원으로 돌아왔어요':visited[n]?n:`${n}에 왔어요!`);visited[n]=1;D.happy=3}
  for(const f of FR){
    if(!on){f.c.DOG.visible=false;continue}
    const d=f.D,q=Math.hypot(d.x-D.x,d.z-D.z);va.set(d.x,1.2,d.z).sub(CAM.position);CAM.getWorldDirection(vb);const dep=va.dot(vb),vis=q<44&&dep>-2&&va.length()<62;
    if(q>70){f.c.DOG.visible=false;continue}curF=f;const inp=think(f,dt);sepDogs(D,d,D.v>.5?.75:1);
    asFriend(f,()=>{drive(inp,dt);DOG.visible=vis;if(vis){const L=dep<9?13:dep<17?9:dep<30?6:4,n=Math.max(3,Math.min(L,Math.round(L*layersMe/24)));if(furU.uN.value!==n)setLayers(n);animate(T0+f.s.pitch*9,dt)}});
    if(q<6&&(!nf||q<nf.near))nf=f;if(on&&q<6.5&&!D.watch&&D.v<4&&!D.climb)D.watch={x:d.x+Math.sin(d.yaw)*.9,y:d.hy,z:d.z+Math.cos(d.yaw)*.9};
  }
  for(let i=0;i<FR.length;i++)for(let j=i+1;j<FR.length;j++)if(on)sepDogs(FR[i].D,FR[j].D,.5);
  {const g=on&&D.v<1.2&&FR.filter(f=>f.st==='greet'||f.st==='bow').length;if(!g)cam.side=null;else if(cam.side==null){const b=D.yaw+Math.PI,s=angd(cam.yaw-b)<0?-1:1;cam.side=b+s*1.05}}
  curF=null;const e=$('tag');if(nf&&on&&T0-sayT>1.6){va.set(nf.D.x,nf.hy+1.35,nf.D.z).project(CAM);if(va.z<1&&Math.abs(va.x)<1&&Math.abs(va.y)<1){e.hidden=false;const t=nf.s.n+nf.love;if(e.dataset.t!==t){e.dataset.t=t;e.innerHTML=`${nf.s.n}<small>${nf.s.k}</small><em>${'♥'.repeat(nf.love)}${'♡'.repeat(5-nf.love)}</em>`}e.style.transform=`translate(${(va.x+1)/2*innerWidth}px,${(1-va.y)/2*innerHeight}px) translate(-50%,-100%)`}else e.hidden=true}else if(!e.hidden)e.hidden=true;
}
SFX.sniff=()=>{for(let i=0;i<4;i++)hiss(AC.currentTime+i*.13,'bandpass',1500+i*120,1.8,.10,.02,.06,2100)};

function friendsReset(){SNS.liveAt=T0+25;for(const f of FR){const d=f.D;Object.assign(d,ZERO(),{x:f.s.at[0],z:f.s.at[1],reg:f.s.reg,yaw:Math.random()*6,wantSit:false,sit:0,busy:null,pee:0});Object.assign(f,{st:'wander',t:1+Math.random()*2,cd:2,go:false,play:0,got:0});for(const L of f.c.LEGS){L.p.set(d.x,0,d.z);L.down=false;L.step=0}}hopSay=false}

/* ---------- 들판 구경거리 ---------- */
let zoneN='',petT=0,shk=0;
function worldStep(dt,on){
  if(rpgOn)return;
  for(let i=0;i<DUCK.length;i++){const k=DUCK[i],L=i?DUCK[i-1]:null,dx=k.x-D.x,dz=k.z-D.z,q=Math.hypot(dx,dz);let tx,tz;if(q<5&&on){tx=k.x+dx;tz=k.z+dz;k.v=3}else if(L){tx=L.x-Math.sin(L.a)*1.1;tz=L.z-Math.cos(L.a)*1.1;k.v=Math.min(2.4,.4+Math.hypot(tx-k.x,tz-k.z)*1.2)}else{const w=T0*.13;tx=POND[0]+Math.cos(w)*6.5+Math.cos(w*2.7)*2;tz=POND[1]+Math.sin(w)*6.5;k.v+=(1-k.v)*damp(1,dt)}
    k.a+=angd(Math.atan2(tx-k.x,tz-k.z)-k.a)*damp(3,dt);k.x+=Math.sin(k.a)*k.v*dt;k.z+=Math.cos(k.a)*k.v*dt;const x=k.x-POND[0],z=k.z-POND[1],r=Math.hypot(x,z),l=POND[2]-1.8;if(r>l){k.x=POND[0]+x/r*l;k.z=POND[1]+z/r*l}k.m.position.set(k.x,.02+.03*Math.sin(T0*2+i),k.z);k.m.rotation.set(0,k.a,.04*Math.sin(T0*3+i*2))}
  if(!on)return;
  // 물에서 나오면 몸 털기
  if(D.wet)D.wetT=Math.min(3,(D.wetT||0)+dt);else if(D.wetT>1&&D.v<2.5&&!D.air){D.wetT=0;D.shake=0;sfx('shake');shk=1.2}
  if(shk>0){shk-=dt;for(let i=0;i<2;i++){const a=Math.random()*6.28;spawn('water',D.x+rr(.4),1.3+rr(.5),D.z+rr(.4),Math.cos(a)*3.2,1.5+Math.random()*1.6,Math.sin(a)*3.2,.55,.15)}}
  // 벚꽃잎
  if(Math.hypot(D.x+28,D.z+78)<24&&(petT-=dt)<0){petT=.12;const a=Math.random()*6.28,r=Math.random()*9;spawn('petal',D.x+Math.cos(a)*r,6.5+Math.random()*2,D.z+Math.sin(a)*r,rr(.8)+.4,-1.1,rr(.8),5,.24)}
  // 허들
  for(const h of HURDLE){h.cd-=dt;h.t+=dt;const x=D.x-h.x,z=D.z-h.z,c=Math.cos(h.a),s=Math.sin(h.a),u=x*c-z*s,w=x*s+z*c;if(Math.abs(u)<1.9&&Math.abs(w)<1.1&&h.cd<=0){if(Math.abs(w)<.35){h.cd=1.2;if(D.y>.55){h.n=(h.n||0)+1;sfx('bone',false);say('통과!');D.happy=2;for(let i=0;i<6;i++)spawn('star',h.x+rr(1.6),1+rr(.6),h.z+rr(1.6),rr(1),2,rr(1),.7,.3)}else if(h.t>3){h.t=0;sfx('bounce',2)}}}
    const k=h.t<2.6?Math.min(1,h.t*5):1-cl((h.t-2.6)*3);h.bar.position.set(.0,.82-.72*(h.t<3.1?k:0),(h.t<3.1?k:0)*.4);h.bar.rotation.y=(h.t<3.1?k:0)*.35}
  // 큰 공 밀기
  {const b=BIGB,p=b.m.position,f=FENCES[2];for(const d of[D,...FR.filter(q=>q.s.reg===2).map(q=>q.D)]){const x=p.x-d.x-Math.sin(d.yaw)*.7,z=p.z-d.z-Math.cos(d.yaw)*.7,q=Math.hypot(x,z)||.01;if(q<1.85&&d.y<1.6){const w=Math.max(1.5,d.v*1.35);b.vx+=(x/q*w-b.vx)*.6;b.vz+=(z/q*w-b.vz)*.6;if(d.v>3&&b.vy===0&&p.y<1.2){b.vy=3.2+d.v*.35;if(d===D)sfx('bounce',3)}p.x+=x/q*(1.85-q);p.z+=z/q*(1.85-q)}}
   b.vx*=1-damp(.55,dt);b.vz*=1-damp(.55,dt);b.vy-=16*dt;p.x+=b.vx*dt;p.z+=b.vz*dt;p.y+=b.vy*dt;if(p.y<1.15){p.y=1.15;b.vy=b.vy<-1.5?-b.vy*.55:0}
   const x=p.x-f.x,z=p.z-f.z,r=Math.hypot(x,z),l=f.R-1.4;if(r>l){const nx=x/r,nz=z/r,q=b.vx*nx+b.vz*nz;if(q>0){b.vx-=1.7*q*nx;b.vz-=1.7*q*nz}p.x=f.x+nx*l;p.z=f.z+nz*l}
   for(const d of[D,...FR.filter(q=>q.s.reg===2).map(q=>q.D)]){if(d.y>1.6)continue;const x=d.x+Math.sin(d.yaw)*.7-p.x,z=d.z+Math.cos(d.yaw)*.7-p.z,q=Math.hypot(x,z)||.01;if(q<1.7){d.x+=x/q*(1.7-q);d.z+=z/q*(1.7-q);d.v*=.8}}
   const v=Math.hypot(b.vx,b.vz);if(v>.02){b.ax.set(b.vz/v,0,-b.vx/v);b.m.quaternion.premultiply(b.q.setFromAxisAngle(b.ax,v*dt/1.15))}}
  // 새로운 곳에 오면 이름 알려 주기
  if(D.reg===-1&&!D.hop){const z=ZONE.find(q=>Math.hypot(D.x-q.x,D.z-q.z)<q.r);const n=z?z.n:'';if(n!==zoneN){zoneN=n;if(n&&T0-sayT>1){say(visited[n]?n:`${n}에 왔어요!`);visited[n]=1}}else if(!n&&Math.hypot(D.x,D.z)>OUTR-.6&&T0-sayT>4&&D.v>1)say('여기가 들판 끝이에요')}
  mapStep(dt);
}
/* ---------- 작은 지도 ---------- */
let mapBg=null,mapT=0;REVIVE.push(()=>{mapBg=null});
function mapStep(dt){
  mapT-=dt;if(mapT>0)return;mapT=.1;const c=$('map'),S_=c.width,k=S_/2/(OUTR+7),X=v=>S_/2-v*k,Z=v=>S_/2-v*k,x=c.getContext('2d');   // 처음 카메라처럼 위가 +z
  if(!mapBg){mapBg=document.createElement('canvas');mapBg.width=mapBg.height=S_;const y=mapBg.getContext('2d',{willReadFrequently:true}),dot=(a,b,r,f)=>{y.fillStyle=f;y.beginPath();y.arc(X(a),Z(b),r*k,0,7);y.fill()};
    y.beginPath();y.arc(S_/2,S_/2,S_/2-2,0,7);y.clip();y.fillStyle='#8fbb63';y.fillRect(0,0,S_,S_);y.strokeStyle='#d6b27c';y.lineWidth=4*k;y.lineCap='round';for(const r of ROADS){y.beginPath();y.moveTo(X(r[0]),Z(r[1]));y.lineTo(X(r[2]),Z(r[3]));y.stroke()}
    dot(POND[0],POND[1],POND[2]+2,'#e6d2a0');dot(POND[0],POND[1],POND[2],'#5fb4d0');for(const t of TREE)dot(t.x,t.z,3.4*t.s,t.x<-8&&t.z<-55&&Math.hypot(t.x+28,t.z+78)<24?'#ffb7ca':'#5c8f3f');
    for(const f of FENCES){y.strokeStyle='#fffaf0';y.lineWidth=3;y.fillStyle='rgba(255,255,255,.16)';y.beginPath();y.arc(X(f.x),Z(f.z),f.R*k,0,7);y.fill();y.stroke()}}
  x.clearRect(0,0,S_,S_);x.drawImage(mapBg,0,0);snsMap(x,X,Z);for(const f of FR){x.fillStyle=f.love>=5?'#ff6f91':'#ffd34d';x.strokeStyle='#3b2a1e';x.lineWidth=2;x.beginPath();x.arc(X(f.D.x),Z(f.D.z),5.5,0,7);x.fill();x.stroke()}
  x.save();x.translate(X(D.x),Z(D.z));x.rotate(-D.yaw);x.fillStyle='#fff';x.strokeStyle='#e5483b';x.lineWidth=4;x.lineJoin='round';x.beginPath();x.moveTo(0,-13);x.lineTo(9,10);x.lineTo(0,5);x.lineTo(-9,10);x.closePath();x.stroke();x.fill();x.restore()}
const SNS_IMG={av:'av.webp?v='+(window.BAOV||0),ph:'ph.webp?v='+(window.BAOV||0),ic:'ic.webp?v='+(window.BAOV||0),gi:'gi.webp?v='+(window.BAOV||0),mi:'mi.webp?v='+(window.BAOV||0)};

document.documentElement.style.setProperty('--ic',`url("${SNS_IMG.ic}")`);document.documentElement.style.setProperty('--gi',`url("${SNS_IMG.gi}")`);document.documentElement.style.setProperty('--mi',`url("${SNS_IMG.mi}")`);/* ========== 25. 킁킁 소식: 동네 강아지들과 글 (AI가 쓴 글) ========== */
const DOGS=[['초코','푸들'],['콩이','치와와'],['보리','시바견'],['식빵','웰시코기'],['까미','푸들'],['소시지','닥스훈트'],['점박이','달마시안'],['눈송이','허스키'],['호두','골든 리트리버'],['뭉치','푸들'],['살구','푸들'],['콜라','닥스훈트'],['만두','웰시코기'],['감자','시바견'],['흑임자','시바견'],['구름','허스키'],['레오','골든 리트리버'],['초롱','치와와'],['땅콩','치와와'],['단추','달마시안'],['인절미','골든 리트리버'],['보스','허스키'],['꼬물','푸들'],['여름','골든 리트리버'],['바오','말티푸']];
const PLACE={p:'공원',b:'공원 벤치',f:'공원 울타리',v:'강아지 마을',y:'놀이터',w:'연못가',c:'벚꽃길',o:'할아버지 나무',m:'들판'};
// 누가|어디|사진 번호|글|누구:댓글|누구:댓글
const SNS_T=`0|b|6|벤치 밑이 명당이에요. 누가 앉으면 과자 부스러기가 내려와요.|3:몇 시쯤 가면 되나요|8:저도 내일 갈게요!
0|p||오늘 처음 보는 냄새를 세 개나 맡았어요. 세 분 다 좋은 분 같아요.|9:혹시 그중에 저도 있나요...|8:초코는 다 좋대
0|c||벚꽃잎이 코에 앉았는데 재채기하기 아까워서 참았어요.|10:그거 완전 예쁜데|4:3초 뒤에 했잖아. 봤어.
0|f||울타리 틈으로 지나가는 분들께 인사했어요. 열두 분이 받아 주셨어요!|8:인사왕이다|13:나는 안 받았어
1|v|0|이 집 내 집. 크기 보고 놀라지 마. 마음이 큰 거야.|21:좋은 집이네|18:누나 멋있어요
1|p||방금 나 보고 작다고 한 비둘기. 돌아와. 아직 얘기 안 끝났어.|15:콩이 누나 참아|1:안 참아
1|m||들판 접수 완료. 이 냄새 맡았으면 이제 내 동생임.|8:누나!|21:...그래
1|y||큰 공? 내가 밀었어. 바람이 분 거 아니야. 내가 민 거야.|6:바람 불었는데|1:내가 민 거야
2|f|1|울타리는 넘을 수 있다. 다만 오늘은 넘을 기분이 아니다.|14:이해한다|13:나도
2|p||산책 더 하자고 누워 버렸다. 30분 벌었다. 추천.|13:배운다|3:배 깔고 눕는 게 포인트죠
2|o||오래된 나무 냄새. 여기 오면 말이 줄어든다.|19:원래 말 없잖아요|2:더 줄어든다
2|m||불러도 안 간 게 아니다. 들었지만 생각 중이었다.|7:아우우우 나는 바로 가는데!!|2:안다. 들린다.
3|p|2|놀자고 엎드린 건데 다들 쉬는 줄 알아요. 이거 놀자는 자세예요.|5:우리는 차이가 잘 안 보이지|12:맞아 나도 맨날 들어
3|v||엉덩이가 귀엽다는 말을 오늘 네 번 들었습니다. 얼굴도 있습니다.|12:얼굴도 귀여워요|0:엉덩이는 다섯 번도 들을 수 있어요
3|b||간식 봉지 소리는 300미터 밖에서도 들려요. 연구 결과입니다.|18:몇 번 실험했어요?|3:매일요
3|w||연못은 저한테 조금 깊어요. 발만 담갔는데 배까지 젖었어요.|5:그게 발 담근 거야
4|c|7|분홍색 사이에 까만 나. 오늘은 숨는 데 실패했다.|10:근데 사진 진짜 잘 나왔다|0:까미 예뻐요
4|v||어젯밤 개집 3호 앞에서 소시지 냄새. 범인은 현장에 다시 온다.|5:그거 내 이름 냄새야|4:...수사 종료
4|p||나무 밑 뼈다귀가 사라졌다. 단서는 짧은 다리 발자국 네 개.|12:저 아니에요|3:저도 아니에요|4:물어본 적 없는데
4|o||까만 강아지는 밤에 안 보인다고? 그래서 유리하다.|14:동의
5|p|8|사진에 이만큼 들어온 거 처음이에요. 꼬리 끝은 다음 사진에서 만나요.|11:우리 가문의 영광|0:끝까지 다 귀여워요
5|v||앞발은 도착했고요. 뒷발은 지금 오는 중입니다.|11:저도 출발은 했어요|3:도착하면 연락 줘요
5|y||허들 밑으로 지나갔어요. 넘으라는 말은 없었잖아요.|12:천재다|6:규칙 위반 아닌가?
5|b||벤치 밑 통과하는 데 남들 두 배 걸려요. 대신 두 배로 시원해요.|18:부럽다
6|y|5|공 세 바퀴 몰았음! 바람보다 빨랐음! 다음 도전자?|15:나나나나|1:나
6|m||들판 끝에서 끝까지 11초. 중간에 나비 봐서 2초 손해.|23:나비는 봐야지|15:재대결 신청
6|p||몸에 점이 몇 개인지 세다가 잠들었어요. 마흔둘까지 기억남.|19:저는 갈색이라 더 헷갈려요|6:같이 세자
6|w||물 마시러 왔다가 또 뛰었다. 그래서 또 물 마시러 왔다.|16:무한 반복이네
7|w|3|오리 네 마리랑 친구 됐어요! 말이 잘 통해요! 아우우우!|8:오리는 꽥인데?|7:비슷해!
7|v||새벽에 노래한 거 저 맞아요. 앙코르은 안 받았는데 한 번 더 했어요.|4:들었어. 다 들었어.|13:우리도 들었다
7|m||여기 바람 냄새가 딱 겨울이에요. 눈 오면 다 같이 구르기!|15:약속!|21:좋다
7|p||나무한테 오늘 있었던 일 다 말해 줬어요. 잘 들어 줘요.|9:나무는 안 무서워요?|7:하나도 안 무서워! 나무야!
8|w|4|물이다! 첨벙첨벙! 나가면 온몸을 털 거니까 조금 멀리 계세요!|2:이미 젖었다|16:나는 좋았어!
8|p||공 던져 주신 분! 물어 왔는데 가셨더라고요. 아직 가지고 있어요.|0:착하다 호두|16:저한테 던지셔도 돼요
8|b||모르는 분이 쓰다듬어 주셨어요. 이제 아는 분이에요.|9:대단해요...|17:호두는 다 아는 분이야
8|f||나뭇가지 세 개 물고 문 통과하려다 걸렸어요. 비결 아시는 분?|23:옆으로 걸어|8:천재야?!
9|p||방금 낙엽이 저를 따라왔어요. 걸음을 빨리하니까 낙엽도 빨라졌어요.|0:바람이에요, 괜찮아요|4:낙엽은 내가 조사해 둘게
9|f||용기 내서 글 써 봐요. 안녕하세요. 뭉치예요. 끝이에요.|8:뭉치다!!! 반가워!!!|0:잘했어요 뭉치|9:심장이 뛰어요
9|v||초인종 소리가 났는데 우리 집이 아니었어요. 그래도 짖었어요.|17:잘했어|1:만약을 대비한 거지
9|w||물에 강아지가 있어서 놀랐는데 저였어요. 꽤 귀여웠어요.|10:이제 알았어?|0:맞아요 귀여워요
10|c||벚꽃길 오후 네 시. 털 색이 제일 잘 받는 시간이에요. 메모하세요.|4:메모함|20:저는 아무 때나 괜찮던데요
10|p||미용하고 왔어요. 아무도 못 알아봐서 냄새로 증명했어요.|0:냄새는 그대로예요!|8:역시 살구였어
10|b||물웅덩이는 피해 걷습니다. 발은 소중하니까요.|3:저는 웅덩이가 피할 수 없는 높이예요
10|o||나무 그늘 아래 왼쪽 얼굴. 오늘의 사진은 마음속에 저장했어요.|19:공유해 주세요
11|v|15|집 앞에서 한 장. 앞에서 찍으니까 짧아 보이죠? 속으신 거예요.|5:자랑스럽다 동생아|18:옆에서 보면 저보다 세 배 길어요
11|p||땅 파는 중. 왜냐고 묻지 마세요. 저도 파 보고 알려 드릴게요.|2:뭐 나왔나|11:흙이요
11|m||구멍에서 두더지 만났어요. 서로 놀라서 서로 들어갔어요.|4:같은 구멍으로?|11:네
11|y||미끄럼틀 생기면 좋겠어요. 저는 이미 준비된 몸매거든요.|5:찬성
12|y|11|허들 앞에서 고민 중. 뛸까, 밑으로 갈까, 집에 갈까.|5:밑으로!|6:뛰어!|3:간식 먹으러 가자
12|v||양 떼 몰던 피가 흘러서 비둘기를 몰아 봤어요. 말을 안 들어요.|3:비둘기는 원래 그래|1:내가 도와줄까
12|p||점심 먹고 점심 또 먹을 뻔했어요. 거의 다 속였는데.|3:방법 좀
12|f||울타리 판자 사이즈가 딱 제 키예요. 저 숨은 거 아무도 모름.|4:엉덩이 보임|12:앗
13|p|13|불렀나.|2:안 불렀다|13:알겠다|8:둘이 대화하는 거 처음 봐!
13|b||햇볕 자리는 선착순이다. 내가 먼저였다. 어제부터.|14:인정|3:옆자리는요?
13|m||집에 가자는 말을 못 들은 척하는 법. 먼 산을 본다.|2:기본이지|14:풀 냄새 맡는 척도 좋다
13|c||꽃 구경. 안 좋아한다. 그냥 매일 온다.|20:좋아하네요|13:아니다
14|o||나무 밑에 묻어 둔 게 있다. 어디인지는 나도 모른다.|4:찾아 줄까. 의뢰비는 간식 하나.|14:하나는 비싸다
14|p|9|나무는 기대는 거다. 타는 게 아니라.|12:바오는 타던데요|14:...봤다
14|v||오늘 고구마 먹었다. 더 할 말 없다. 완벽했다.|3:자세히 좀요|18:저도 고구마 좋아해요
14|w||물가는 시끄럽다. 오리 때문이 아니다. 눈송이 때문이다.|7:아우? 불렀어?!
15|m|12|달리다가 나무 못 봤어요. 지금은 잘 보여요. 아주 가까이에서.|7:괜찮아?!|6:멈추는 것도 실력이야
15|w||발이 커서 그런지 한 번 들어갔는데 연못 물이 줄었어요.|3:그래서 저한테 딱 맞는군요
15|y||공이 저보다 커요. 처음으로 작은 강아지가 된 기분! 좋다!|1:작은 게 얼마나 멋진 건데|15:이제 알겠어요 누나
15|p||오늘 걸음 수 4만. 네 발이니까 사실 만 걸음.|6:계산 빠르네
16|w||물 밖으로 안 나가기 대회 1등. 참가자 저 혼자였어요.|8:나도 불러 줘!!|3:저는 2등 할게요. 밖에서.
16|p||유모차 탄 아기가 저한테 손 흔들었어요. 저도 꼬리 흔들었어요. 둘 다 오래요.|0:아름다운 이야기예요|8:아기 최고야
16|b||옆에 앉은 할아버지가 한숨 쉬셔서 발 올려 드렸어요. 웃으셨어요.|19:레오 형 최고|2:...잘했다
16|m||구름 구경하다가 진짜 구름이 왔어요. 허스키 구름이요.|15:안녕 레오!
17|v||택배 아저씨 오늘도 물리쳤다. 상자는 두고 도망갔다.|1:훌륭해|3:상자에 뭐 들었어요?
17|p||작은데 목소리 크다고? 반대야. 목소리가 이만큼이라 몸이 줄어든 거야.|18:그런 거였어요?|1:우리 집안 내력이야
17|f||울타리 밖 고양이랑 눈싸움 40초. 내가 이겼다. 고양이가 잤다.|4:그건 이긴 게 맞아?|17:먼저 감았잖아
17|o||여기 메아리 친다. 왕 하면 왕 한다. 그쪽도 만만치 않네.|7:다음에 나도 같이!
18|v||옷 입었는데 걷는 법을 잊어버렸어요. 10분째 서 있어요.|10:예쁘니까 참아|1:한 발씩이야. 오른발부터.
18|p||풀이 제 키만 해요. 여러분이 공원이라고 부르는 곳은 정글이에요.|3:동의합니다|15:내가 업어 줄까?
18|b||무릎 위가 제일 따뜻해요. 바닥은 겨울이고 무릎은 봄이에요.|17:정답
18|c||꽃잎 하나가 이불만 해요. 한 장 가져갑니다.|9:너무 귀여워요
19|o|14|할아버지 나무 둘레가 제 달리기로 스무 걸음이에요. 나이는 안 알려 주셨어요.|4:백 살은 넘었어. 냄새로 알아.|16:인사드리고 가야겠다
19|y||점이 갈색이면 초코칩이래요. 먹으면 안 돼요. 저예요.|3:안 먹어요... 아마도|6:초코칩 형제
19|p||오늘 물어본 것. 개미는 퇴근을 언제 하나요?|11:땅 밑은 내가 좀 아는데, 안 해|19:헉
19|w||물수제비 뜨는 분 봤어요. 돌이 저보다 물을 잘 걸어요.|8:나는 그거 물어 오려다 혼났어
20|c|10|분홍 길 끝까지 걸어 봤어요. 끝에는 다시 시작이 있었어요. 그래서 또 걸었어요.|10:시인이야?|13:나쁘지 않다
20|b||콩고물 냄새 나는 분 지나가셨는데 저인 줄 알고 따라갔어요.|3:위치 좀요
20|p||낮잠 세 시간 잤더니 밤잠이 안 와서 낮잠을 또 잤어요.|2:완벽한 하루다
20|m||들판에 누우면 하늘이 이불이에요. 조금 높게 덮은 이불.|15:그 이불 나야?
21|m||다들 나 보고 무섭다고 한다. 사실 아까 나비 보고 비켜 줬다.|9:저도 나비 무서워요...|21:같이 피하자
21|v||콩이 씨 앞에서는 나도 모르게 앉게 된다.|1:알면 됐어|8:콩이 누나 대단해
21|p||힘이 세서 당긴 게 아니다. 저쪽에서 좋은 냄새가 나서 그랬다.|3:같은 편입니다
21|o||나무 밑에서 혼자 있었는데 뭉치가 옆에 와서 앉았다. 오늘 좋은 날이다.|9:무서웠는데 따뜻했어요|0:감동이에요
22|p||꼬리라는 걸 발견했어요. 쫓아가는 중이에요. 얘도 빨라요.|6:끝까지 가 봐|4:그거 네 거야
22|v||세상에 나온 지 얼마 안 됐어요. 냄새가 너무 많아요. 다 적어야 해요.|0:천천히 맡아요, 꼬물이|8:환영해!!
22|y||공이 굴러왔어요. 공은 살아 있는 거죠?|19:아직 연구 중이야|6:맞아
22|b||신발 끈이라는 친구를 만났어요. 말은 없지만 잘 놀아 줘요.|11:걔 착해
23|m||하루에 세 번은 누워 봐야 들판을 아는 거지. 나는 여섯 번.|20:같이 누워요|13:인정
23|w||젖은 김에 더 젖었다. 이게 사는 거지.|8:맞아!!|10:저는 구경만 할게요
23|p||나뭇가지는 길수록 좋다. 집에 못 들어가면 집이 작은 거다.|8:명언이다|1:집 탓하는 거 멋있네
23|c||꽃잎 위에서 굴렀더니 꽃 냄새가 난다. 오늘은 나도 봄.|20:표현 좋아요|10:사진 찍었어야지`.split('\n').map((l,i)=>{const a=l.split('|');return{id:'t'+i,w:+a[0],pl:a[1],ph:a[2]===''?-1:+a[2],tx:a[3],c:a.slice(4).map(q=>{const k=q.indexOf(':');return{w:+q.slice(0,k),tx:q.slice(k+1)}})}});
// 산책 중에 친구가 방금 남긴 글
const LIVE_T=[['방금 바오 봤어요! 여기서 기다리면 또 지나갈까요?', '좋은 자리 찾아서 한 줄 남기고 가요.', '오늘 날씨 좋아요. 다들 물 챙겨 드세요.', '꽃 옆에서 잠깐 쉬었어요. 이 자리 추천해요.', '지나가는 모든 분께 꼬리 인사 드려요.', '바오는 오늘도 복슬복슬하겠죠?'], ['여기부터 저기까지 내 구역. 지나가는 건 봐줄게.', '바오 지나갔네. 인사는 하고 가지.', '작은 발자국 무시하지 마.', '여기서 세상이 다 보인다. 높이 때문은 아니야.', '누가 내 자리에 앉았어? 냄새로 다 알아.', '오늘도 내가 이겼다. 누구랑? 전부랑.'], ['왔다 간다.', '바오가 지나갔다. 나쁘지 않은 녀석이다.', '여기 바람이 괜찮다.', '조금만 더 있다 간다.', '말 걸지 마라. 아니, 걸어도 된다.', '좋은 자리다. 기억해 둔다.'], ['간식 냄새 따라왔는데 아무것도 없네요. 기록만 남깁니다.', '조금 뛰었더니 배고파요.', '짧은 다리로 여기까지 온 거 칭찬해 주세요.', '오늘 걸음 수는 많은데 간 거리는 짧아요.', '엉덩이 먼저 보고 인사하셔도 괜찮아요.', '풀 맛은 어제랑 같았습니다.'], ['바오, 11시 방향 통과. 걸음 경쾌함.', '저쪽에 뭔가 있었다. 지금은 없다.', '까만 그림자가 보이면 나다.', '발자국 세 개, 냄새 두 개. 사건은 아니었다.', '조용히 다녀감. 소리는 바람이 냈다.', '바오 털로 추정되는 하얀 털 발견.'], ['제 글은 길어요. 저처럼요. 그래도 오늘은 짧게 안녕.', '여기서 저기까지 몸으로 재 봤어요. 딱 저 하나.', '바오는 짧아서 사진 찍기 좋겠다.', '여기까지 오는 데 앞발은 1분, 뒷발은 2분.', '그늘이 길어서 저랑 잘 맞아요.', '방향 바꿀 때 공간 좀 부탁드려요.'], ['여기서 출발! 어디까지 가지? 몰라!', '바오보다 빨랐다. 아마도.', '점 하나 여기 두고 간다. 농담임.', '쉬는 것도 전속력으로 쉰다!', '방금 나 봤어? 못 봤으면 빨랐던 거야!', '바람이랑 비겼음. 내일 다시 함.'], ['아우우우! 다들 어디 있어요?', '바오 만나서 신나는 노래 만들었어요. 지금 부를게요.', '방금 구름이 허스키처럼 생겼었어요.', '구름한테 인사했는데 대답이 늦네요!', '여기서 부르면 어디까지 들릴까요? 아우우!', '오늘 기분 백 점! 내일은 백십 점!'], ['지나가다 들렀어요! 모두 좋은 하루!', '바오랑 친구예요. 자랑하려고 썼어요.', '나뭇가지 두고 가요. 필요하신 분 쓰세요.', '처음 뵙는 냄새가 있네요! 친구 해요!', '잠깐 앉았다 가요. 옆자리 비어 있어요!', '누가 저 불렀어요? 아니어도 왔어요!']];
// 바오 글과 댓글에 답하는 말. 글에 들어 있는 낱말을 보고 고름
const REPLY=[
  [/배고|간식|(?:^|[^가-힣])(?:밥|닭|고기|소고기|치킨|고구마|우유|껌|뼈다귀|사료)|먹(?:고|을|자|었|는|으|어|고파)|맛있|냠/,['3:간식 얘기 하셨나요? 지금 갑니다.','12:한 입만요. 아니 두 입.','18:저도 배고파요.','14:고구마라면 나도 낀다.','8:나눠 먹으면 더 맛있대!','20:냄새만으로 배불러요. 거짓말이에요.']],
  [/사랑|좋아|좋다|좋네|좋은|좋았|귀여|귀엽|예쁘|예뻐|예쁜|이쁘|이뻐|최고|행복|신나|신난|신났|기뻐|기쁘|기뻤/,['0:읽는데 꼬리가 저절로 움직였어요.','8:나도 나도! 오늘 최고야!','10:좋은 건 같이 좋아해야죠.','16:이런 글 매일 맡고 싶다.','23:그래, 이게 사는 거지.','13:...나쁘지 않다.']],
  [/슬프|슬퍼|슬픈|슬펐|외로|외롭|심심|힘들|힘드|힘든|무서|무섭|싫|우울|아프|아파|아팠|보고 ?싶|울었|눈물|속상|안 ?좋|별로|지쳤|지친/,['0:옆에 있을게요. 벤치로 오세요.','9:저도 자주 그래요. 같이 있으면 좀 나아요.','16:발 하나 올려 줄게.','21:누가 그랬어. 아니다. 일단 옆에 앉아.','8:내가 갈게! 거기 있어!','2:말 안 해도 된다. 같이 걷자.']],
  [/안녕|반가|반갑|처음|(?:^|[^가-힣])하이(?:[ !~]|$)|ㅎㅇ|인사/,['8:안녕!!! 바오!!! 안녕!!!','0:반가워요 바오. 냄새 잘 맡았어요.','9:아, 안녕하세요...','7:아우우! 바오다!','1:그래. 인사성 밝네.','22:안녕이 뭐예요? 좋은 거죠?']],
  [/누구(?!나)|친구|놀자|같이 ?(?:놀|가|뛰|산책|먹)/,['8:나! 나랑 놀자!','6:잡기 놀이면 나지.','15:저 갈게요! 지금 출발!','22:저도 친구 해도 돼요?','5:앞발은 이미 가고 있어요.','3:간식 있으면 더 좋고요.']],
  [/내 ?땅|내 ?꺼|내 ?거(?:야|임|다|!|$)|구역|대장|(?:^|[^가-힣])왕(?:이|은|!| |$)|짱|접수/,['1:잠깐. 거기 내 구역인데.','21:좋다. 오늘은 네가 대장이다.','2:그 나무는 내가 먼저였다. 넘어가 주겠다.','17:도전장이야? 목소리로 겨루자.','4:기록해 두겠다.','11:땅 밑은 제 겁니다.']],
  [/(?:^|[^가-힣])공(?:을|이|은|놀|던|!| |$)|뛰|달리|달렸|산책|놀았|놀이/,['6:몇 초 나왔어? 기록 알려 줘.','15:다음엔 나도 불러 줘요!','8:공! 공이라고 했어! 공!','12:저는 짧은 코스로 부탁드려요.','23:뛰고 나면 눕는 것도 잊지 마.']],
  [/춥|추워|추웠|더워|더웠|덥|(?:^|[^가-힣])(?:비|눈)(?:가|이|도)? ?(?:와|온|오|왔|내|맞)|날씨|햇살|햇볕|바람|봄(?:이|은|날|바람)|여름|겨울|가을|꽃/,['7:눈 오면 꼭 나와! 같이 구르자!','13:햇볕 자리는 내가 맡아 뒀다.','20:바람 냄새가 글에서도 나요.','10:그런 날은 사진이 잘 나와요.','18:바닥은 추워요. 무릎이 좋아요.']],
  [/졸려|졸리|졸린|졸았|(?:^|[^가-힣])잠(?:이|을|들|잤| |$)|낮잠|피곤|자고 ?(?:싶|있)|하품/,['20:낮잠은 많을수록 좋아요.','23:일단 누워. 거기서부터 시작이야.','13:자라. 내가 보고 있겠다.','2:좋은 선택이다.']],
  [/(?:^|[^가-힣])쉬(?:를|했|하|야|마|이|!|~| *$)|마킹|오줌|냄새|킁킁|응가|똥/,['4:음. 오늘 물 많이 마셨군. 다 나와.','19:이 냄새는 몇 시간 가요?','3:아침에 닭고기 드셨네요.','14:시원했으면 됐다.','0:바오 냄새는 항상 포근해요.','17:좋은 냄새야. 물론 내가 더 진하지만.']],
  [/ㅋㅋ|ㅎㅎ|웃|재밌|재미있/,['5:웃겨서 허리가 다 꺾였어요. 길어서 오래 걸렸어요.','7:아우하하하!','22:왜 웃어요? 저도 웃을래요!','12:엉덩이까지 웃었어요.']],
  [/[?？]|(?:할|될|갈|볼|줄|먹을|있을|일)까|나요|어때/,['4:조사해 보고 알려 줄게.','19:저도 그게 궁금했어요!','2:모른다.','8:몰라! 그래도 좋은 질문이야!','11:파 보면 나올지도 몰라요.']]];
const REPLY_ANY=['0:바오 글 기다렸어요.','1:음. 잘 썼네. 인정.','2:맡았다.','3:냄새 맡느라 3분 서 있었어요.','4:다녀감. 까만 털 하나 남김.','5:처음부터 끝까지 읽었어요. 저 긴 거 잘해요.','6:이 글 보러 전속력으로 왔음!','7:아우우우! 바오 글이다!','8:바오다!!! 좋아!!!','9:조용히 읽고 가요... 좋았어요.','10:오늘 글 느낌 있다.','11:이 밑에 뭐 묻어 두셨어요?','12:댓글은 제가 1등이죠? 아닌가?','13:읽었다.','14:짧고 좋다.','15:저도 옆에 하나 남겼어요!','16:바오 덕분에 산책길이 재밌어졌어.','17:왕! 나도 왔다 간다!','18:글씨가 저보다 커요.','19:질문 있어요. 바오는 왜 그렇게 복슬복슬해요?','20:천천히 읽으니까 더 좋네요.','21:말은 안 했지만 매일 읽고 있다.','22:바오 형이에요? 누나예요?','23:이런 글 밑에 눕고 싶다.'];
const REPLY_BACK=['0:답해 줘서 고마워요, 바오.','1:좋아. 기억해 둘게.','2:알겠다.','3:그 얘기 간식 먹으면서 더 해요.','4:접수했다.','5:긴 답장 쓰고 싶은데 발이 짧아요.','6:오케이! 그럼 달리면서 생각해 볼게!','7:아우! 바로 그거야!','8:바오가 나한테 말했어!!!','9:저한테 말 걸어 주신 거죠...? 기뻐요.','10:말 예쁘게 한다, 바오.','11:땅 파다가 봤어요. 반가워요.','12:바오 최고. 엉덩이 흔드는 중.','13:음.','14:고맙다.','15:헤헤. 바오랑 얘기했다!','16:따뜻하네. 고마워.','17:왕왕! 좋다는 뜻이야!','18:크게 말해 줘서 잘 들렸어요.','19:그럼 하나만 더 물어봐도 돼요?','20:그 말 오늘 베고 잘게요.','21:...고맙다. 정말로.','22:대답이 왔어요! 적어 둘게요!','23:좋다. 이따 들판에서 보자.'];
// 그 강아지만의 말이 없을 때 쓰는 답 (REPLY와 같은 순서)
const REPLY_GEN=[['간식 얘기엔 못 참지.','먹을 거면 나도 불러 줘.'],['바오가 좋다니 나도 좋다.','그 말 들으니까 꼬리가 움직였어.'],['무슨 일 있으면 여기로 와. 같이 있자.','괜찮아. 냄새만 맡아도 옆에 있는 거야.'],['안녕 바오! 반가워.','바오구나. 냄새 기억해 둘게.'],['좋아, 놀자! 들판에서 만나.','친구지. 벌써 냄새도 외웠어.'],['오, 자신감 좋은데?','그럼 거기는 바오 자리로 쳐 줄게.'],['다음엔 같이 뛰자.','산책 얘기는 언제 들어도 좋아.'],['오늘 바람 냄새 좋더라.','그런 날엔 산책을 두 번 해야지.'],['푹 자. 내일 또 걷자.','나도 하품 옮았어.'],['냄새로 다 알지.','시원했겠다.'],['나도 웃었어.','꼬리로 웃는 중이야.'],['글쎄, 냄새 더 맡아 보고 말해 줄게.','좋은 질문이야. 나도 생각해 볼게.']],
REPLY_GENP=[['간식 얘기엔 못 참아요.','드실 거면 저도 불러 주세요.'],['바오가 좋다니 저도 좋아요.','그 말 들으니까 꼬리가 움직였어요.'],['무슨 일 있으면 여기로 와요. 같이 있어요.','괜찮아요. 냄새만 맡아도 옆에 있는 거예요.'],['안녕하세요 바오! 반가워요.','바오군요. 냄새 기억해 둘게요.'],['좋아요, 놀아요! 들판에서 만나요.','친구죠. 벌써 냄새도 외웠어요.'],['오, 자신감 멋져요.','그럼 거기는 바오 자리예요.'],['다음엔 같이 뛰어요.','산책 얘기는 언제 들어도 좋아요.'],['오늘 바람 냄새 좋더라고요.','그런 날엔 산책을 두 번 해야죠.'],['푹 자요. 내일 또 걸어요.','저도 하품 옮았어요.'],['냄새로 다 알아요.','시원했겠어요.'],['저도 웃었어요.','꼬리로 웃는 중이에요.'],['글쎄요, 냄새 더 맡아 보고 말해 줄게요.','좋은 질문이에요. 저도 생각해 볼게요.']],
POLITE=new Set([0,3,5,9,10,11,12,15,18,19,20,22]),SAD_I=2,genOf=(i,w)=>(POLITE.has(w)?REPLY_GENP:REPLY_GEN)[i].map(t=>w+':'+t);
const catsOf=t=>{const k=REPLY.map((r,i)=>r[0].test(t)?i:-1).filter(i=>i>=0);return k.includes(SAD_I)?[SAD_I]:k};   // 슬픈 글에는 들뜬 말을 섞지 않음
// 글쓰기 추천 문장
const SUGG={any:['바오 왔다 감!','여기 냄새 마음에 들어요.','오늘 산책도 최고예요.','이 글 맡은 친구, 나랑 놀자!','지금 간식 생각하는 중.','다음에 또 올게요. 내 자리 맡아 줘요.'],b:['벤치 밑에서 과자 부스러기 기다리는 중.'],f:['이 울타리 안쪽은 제가 지킬게요.'],p:['공원 한 바퀴 돌고 한 줄 남겨요.'],v:['강아지 마을 놀러 왔어요. 누구 집에 있어요?'],y:['큰 공 굴리러 왔어요. 같이 할 친구?'],w:['물가에 왔어요. 발만 담글지 고민 중.'],c:['벚꽃이랑 나랑 누가 더 복슬복슬해요?'],o:['할아버지 나무님, 안녕하세요. 바오예요.'],m:['들판은 넓고 냄새는 많아요.']};
/* ========== 26. 킁킁 소식: 마킹하면 글쓰기, 냄새 맡으면 글 읽기 ========== */
const SNS={open:false,mode:'',near:null,snap:null,ask:0,auto:false,sniff:0,liveAt:30,t:0,toastAt:0,one:null,tab:'all',ex:{},draw:0};
// 저장된 값이 깨져 있어도 게임은 켜지도록 모양을 하나씩 확인
const isO=o=>!!o&&typeof o==='object'&&!Array.isArray(o),okW=w=>Number.isInteger(w)&&w>=0&&w<=24,nz=v=>Number.isFinite(v),okC=c=>isO(c)&&okW(c.w)&&typeof c.tx==='string'&&nz(c.at),arr=(a,f)=>Array.isArray(a)?a.filter(f):[];
const SD=(r=>{r=isO(r)?r:{};const cm={};if(isO(r.cm))for(const k in r.cm){const l=arr(r.cm[k],okC);if(l.length)cm[k]=l}
  return{p:arr(r.p,p=>isO(p)&&okW(p.w)&&typeof p.id==='string'&&typeof p.tx==='string'&&nz(p.t)&&nz(p.x)&&nz(p.z)&&PLACE[p.pl]).map(p=>({...p,w:24,c:arr(p.c,okC)})),like:isO(r.like)?r.like:{},cm,rd:isO(r.rd)?r.rd:{},live:arr(r.live,p=>isO(p)&&LIVE_T[p.w]&&LIVE_T[p.w][p.k]&&nz(p.t)&&nz(p.x)&&nz(p.z)&&PLACE[p.pl])}})(store.get('sns',{}));
let SI=store.get('snsI',{});if(!isO(SI))SI={};
const saveS=()=>{while(SD.p.length>60){const o=SD.p.shift();delete SI[o.id]}for(;;){if(store.set('sns',SD))return true;const k=Object.keys(SI).sort();if(!k.length)return false;delete SI[k[0]];store.set('snsI',SI)}},   // 공간이 모자라면 오래된 사진부터 비움
  saveI=()=>{let k=Object.keys(SI).sort();while(k.length>30)delete SI[k.shift()];for(;;){try{localStorage.setItem('bao.snsI',JSON.stringify(SI));return}catch(e){k=Object.keys(SI).sort();if(!k.length)return;delete SI[k[0]]}}};
const hs=(a,b)=>{let h=(a*374761393+b*668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const josa=(n,a,b)=>{const c=n.charCodeAt(n.length-1)-44032;return n+(c>=0&&c%28?a:b)},BAO_=24;
const ago=t=>{const s=(Date.now()-t)/1000;return s<50?'방금':s<3600?Math.max(1,Math.round(s/60))+'분 전':s<86400?Math.round(s/3600)+'시간 전':s<172800?'어제':Math.round(s/86400)+'일 전'};
/* ---------- 오늘의 동네 글: 날짜로 골라서 시간이 되면 하나씩 올라옴 ---------- */
let feedC=[],feedAt=0;
function aiFeed(){
  const now=Date.now();if(Math.abs(now-feedAt)<20000&&feedC.length)return feedC;feedAt=now;const z=new Date(now);z.setHours(0,0,0,0);const d0=Math.round((z.getTime()-z.getTimezoneOffset()*60000)/864e5),L=[];
  for(let d=0;d<4;d++){const base=new Date(z);base.setDate(base.getDate()-d);for(let k=0;k<10;k++){const D_=d0-d,T=SNS_T[((D_*10+k)*37)%SNS_T.length],t=base.getTime()+(360+k*98+hs(D_,k)*70)*6e4;if(t>now)continue;
    L.push({id:T.id+'d'+D_,w:T.w,pl:T.pl,ph:T.ph,tx:T.tx,t,c:T.c.map((c,i)=>({w:c.w,tx:c.tx,at:t+(4+i*17+hs(D_+i,k)*25)*6e4})),lk:5+Math.floor(hs(k,D_)*34)})}}
  return feedC=L.sort((a,b)=>b.t-a.t)}
const livePosts=()=>{const now=Date.now();SD.live=SD.live.filter(p=>now-p.t<864e5).slice(-12);return SD.live.map(p=>({id:'l'+p.t,w:p.w,pl:p.pl,ph:-1,tx:LIVE_T[p.w][p.k],t:p.t,x:p.x,z:p.z,c:[],lk:3+p.t%9}))};
const allPosts=()=>[...SD.p,...livePosts(),...aiFeed()].sort((a,b)=>b.t-a.t),findPost=id=>allPosts().find(p=>p.id===id);
const comms=p=>[...(p.c||[]),...(SD.cm[p.id]||[])].sort((a,b)=>a.at-b.at),likes=p=>{const m=Math.max(0,Date.now()-p.t)/6e4;return Math.floor((p.lk||8)*(1-Math.exp(-m/(p.w===BAO_?9:60))))+(SD.like[p.id]?1:0)};
/* ---------- 답글 고르기 ---------- */
const pickL=(L,used)=>{const a=L.map(s=>[+s.slice(0,s.indexOf(':')),s.slice(s.indexOf(':')+1)]).filter(q=>!used.has(q[0]));return a.length?a[Math.floor(Math.random()*a.length)]:null};
function repliesFor(tx){                                    // 글 속 낱말에 맞는 말 먼저, 나머지는 각자 성격대로
  const used=new Set(),out=[],hit=catsOf(tx),sad=hit[0]===SAD_I,n=3+Math.floor(Math.random()*3),now=Date.now();let s=5+Math.random()*3;
  for(let i=0;i<n;i++){const src=sad||hit.length&&i<Math.min(3,hit.length*2)?REPLY[hit[i%hit.length]][1]:REPLY_ANY,q=pickL(src,used)||(sad?null:pickL(REPLY_ANY,used));if(!q)break;used.add(q[0]);out.push({w:q[0],tx:q[1],at:now+s*1000});s+=[14,40,130,600,2400][i]*(.7+Math.random()*.6)}
  return out}
/* ---------- 사진: 다리 든 순간을 찍어 둠 ---------- */
function snapView(){let best=null;
  for(const[a,s]of[[.8,1],[1.15,1],[.5,1],[.8,-1],[1.2,-1],[1.6,1]]){const y=D.yaw+a*s*D.ps,pd=Math.hypot(D.x-POND[0],D.z-POND[1]),c=clear(D.x,D.z,Math.sin(y),Math.cos(y),7.2)-(pd<POND[2]+9&&Math.hypot(D.x+Math.sin(y)*7-POND[0],D.z+Math.cos(y)*7-POND[1])<Math.max(pd,POND[2]+2)?3:0);if(!best||c>best[1]+.6)best=[y,c];if(c>=7)break}
  const d=cl(best[1],4.2,7),y=best[0];return{y,d,eye:V(D.x+Math.sin(y)*d,2.0,D.z+Math.cos(y)*d)}}
function snapBao(){
  const{y,d}=SNS.view||snapView(),C=CAM,s0={p:C.position.clone(),q:C.quaternion.clone(),f:C.fov,a:C.aspect},k=SKY.position.clone(),as=C.aspect;
  C.fov=as>=1?36:2*Math.atan(Math.tan(18*Math.PI/180)/as)*180/Math.PI;C.updateProjectionMatrix();C.position.set(D.x+Math.sin(y)*d,2.0,D.z+Math.cos(y)*d);C.lookAt(D.x-Math.sin(D.yaw)*.1,1.45,D.z-Math.cos(D.yaw)*.1);C.updateMatrixWorld();SKY.position.set(C.position.x,0,C.position.z);cullT=0;treeCull(0);
  const nf=FX.filter(f=>f.s.visible&&(f.t===0||f.k==='scent'));for(const f of nf)f.s.visible=false;const mk_=MKP.filter(o=>o.g.visible);for(const o of mk_)o.g.visible=false;   // 막 생겨서 아직 크기가 안 정해진 방울은 빼고
  let u='';try{R.render(SC,C);const w=cv.width,h=cv.height,m=Math.min(w,h),o=document.createElement('canvas');o.width=o.height=340;o.getContext('2d').drawImage(cv,(w-m)/2,(h-m)/2,m,m,0,0,340,340);u=o.toDataURL('image/jpeg',.80)}catch(e){}
  C.position.copy(s0.p);C.quaternion.copy(s0.q);C.fov=s0.f;C.aspect=s0.a;C.updateProjectionMatrix();C.updateMatrixWorld();SKY.position.copy(k);cullT=0;treeCull(0);for(const f of nf)f.s.visible=true;for(const o of mk_)o.g.visible=true;SNS.eye=SNS.view=null;return u}
const placeOf=(x,z,r)=>{if(r===1)return'v';if(r===2)return'y';if(r===0)return Math.hypot(x+3,z+25)<8?'b':Math.hypot(x,z)>FENCES[0].R-6?'f':'p';const q=ZONE.find(o=>Math.hypot(x-o.x,z-o.z)<o.r+2);return q?{연못:'w',벚꽃길:'c'}[q.n]||'o':'m'};
{const old=onPotty;onPotty=(k,e)=>{old(k,e);if(k!=='pee'||mode!=='free'||rpgOn)return;
  if(e==='start'){SNS.snap=null;SNS.txt='';SNS.ask=0}else if(e===1){SNS.shot=.8;SNS.view=snapView();SNS.eye=SNS.view.eye}else if(e==='stop'){SNS.shot=0;SNS.auto=false;SNS.eye=SNS.view=null}
  else if(e==='end'&&SNS.snap){if(SNS.auto){SNS.auto=false;openW()}else{SNS.ask=5.5;SNS.ax=D.x;SNS.az=D.z;if(!store.get('snsTip',0)){store.set('snsTip',1);setTimeout(()=>{if(SNS.ask>0)say('마킹에 글을 남겨 보세요')},1300)}}}}}
/* ---------- 마킹 자리 ---------- */
const SPOT={};function spots(){                            // p의 첫 자리는 산책을 시작하면 바로 보이는 곳
  const put=(k,x,z)=>{for(let i=0;i<4;i++)for(const h of HIT){const dx=x-h.x,dz=z-h.z,q=Math.hypot(dx,dz)||1,r=h.r+.95;if(q<r){x=h.x+dx/q*r;z=h.z+dz/q*r}}(SPOT[k]=SPOT[k]||[]).push([x,z])},ring=(k,f,r,n,o=0)=>{for(let i=0;i<n;i++){const a=o+i*6.283/n;put(k,f.x+Math.sin(a)*r,f.z+Math.cos(a)*r)}};
  put('p',2.3,9.5);TREE.forEach((t,i)=>{const R_=Math.hypot(t.x,t.z),r=1.35*t.s+1;if(i<6)for(const a of[.4,2.6,4.6])put('p',t.x+Math.sin(a+i)*r,t.z+Math.cos(a+i)*r);else if(t.s===2.1)for(const a of[0,1.2,2.4,3.6,4.8])put('o',t.x+Math.sin(a)*r,t.z+Math.cos(a)*r);else if(Math.hypot(t.x+28,t.z+78)<22)put('c',t.x+Math.sin(i)*r,t.z+Math.cos(i)*r);else if(R_<OUTR-8&&FENCES.every(f=>Math.hypot(t.x-f.x,t.z-f.z)>f.R+4)&&i%3===0)put('m',t.x+Math.sin(i*2)*r,t.z+Math.cos(i*2)*r)});
  for(const x of[-8.8,-5,-1,2.8])put('b',x,-22.4);ring('f',FENCES[0],27.6,11,.3);ring('v',FENCES[1],9.5,8,.2);ring('y',FENCES[2],14,9,.5);ring('w',{x:POND[0],z:POND[1]},POND[2]+2.2,9,.35);
  for(const k in SPOT)SPOT[k]=SPOT[k].filter(([x,z])=>!(k==='y'&&BIGB&&Math.hypot(x-BIGB.m.position.x,z-BIGB.m.position.z)<3))}
let MARK=[],mkAt=0,mkPos={};const MKP=[];                                // 화면에 세울 말풍선들
const avI=new Image(),avT={};let avOK=false;avI.onload=()=>{avOK=true;for(const k in avT)avT[k].draw()};REVIVE.push(()=>{for(const k in avT)avT[k].draw()});avI.src=SNS_IMG.av;
function avTex(w){if(avT[w])return avT[w].t;const c=document.createElement('canvas');c.width=128;c.height=152;c.getContext('2d',{willReadFrequently:true});const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const draw=()=>{const x=c.getContext('2d');x.clearRect(0,0,128,152);x.fillStyle='#3b2a1e';x.beginPath();x.arc(64,64,62,0,7);x.fill();x.beginPath();x.moveTo(44,116);x.lineTo(64,150);x.lineTo(84,116);x.fill();x.fillStyle='#fffaf2';x.beginPath();x.arc(64,64,56,0,7);x.fill();x.beginPath();x.moveTo(52,114);x.lineTo(64,138);x.lineTo(76,114);x.fill();if(avOK){x.save();x.beginPath();x.arc(64,64,50,0,7);x.clip();x.drawImage(avI,w%5*128,(w/5|0)*128,128,128,12,12,104,104);x.restore()}t.needsUpdate=true};avT[w]={t,draw};draw();return t}
function tidyCm(){const A=new Set(allPosts().map(p=>p.id));let k=0;for(const id in SD.cm)if(!A.has(id)){delete SD.cm[id];k=1}if(k)saveS()}   // 사라진 글에 달린 댓글 정리
function buildMarks(){                                      // 최근 글을 그 장소의 자리에 놓기
  const used={},L=[];for(const p of[...SD.p.slice(-12),...livePosts()])L.push({id:p.id,w:p.w,x:p.x,z:p.z,t:p.t});
  for(const p of aiFeed()){if(L.length>=34)break;const S=SPOT[p.pl]||SPOT.p,o=(used[p.pl]=used[p.pl]||new Set());if(o.size>=Math.min(4,S.length))continue;let i=Math.floor(hs(p.t/6e4|0,7)*S.length);if(mkPos[p.id]!=null)i=mkPos[p.id];else if(p.pl==='p'&&!o.size)i=0;while(o.has(i))i=(i+1)%S.length;mkPos[p.id]=i;const[x,z]=S[i];if(L.some(q=>Math.hypot(q.x-x,q.z-z)<2.2))continue;o.add(i);L.push({id:p.id,w:p.w,x,z,t:p.t})}
  MARK=L;tidyCm()}
function mkSprite(){const g=new THREE.Group(),s=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthWrite:false,fog:true})),p=new THREE.Mesh(POOL[0].m.geometry,new THREE.MeshBasicMaterial({map:puT,transparent:true,depthWrite:false}));p.rotation.x=-Math.PI/2;p.position.y=.03;p.scale.setScalar(.72);g.add(s,p);SC.add(g);const o={g,s,p,m:null};MKP.push(o);return o}
fxT.scent=canvasTex(64,64,x=>{x.strokeStyle='rgba(255,236,120,.9)';x.lineWidth=7;x.lineCap='round';x.beginPath();x.moveTo(32,60);x.bezierCurveTo(10,44,54,24,32,5);x.stroke()});
function snsStep(dt){
  const on=state==='play'&&mode==='free'&&!rpgOn;
  if(SNS.shot>0&&(SNS.shot-=dt)<=0&&D.busy==='pee'){SNS.snap={img:snapBao(),x:0,z:0,r:D.reg,t:Date.now()}}
  if(SNS.snap&&!SNS.snap.x&&curPool){SNS.snap.x=curPool.m.position.x;SNS.snap.z=curPool.m.position.z}
  if(!on){SNS.eye=null;for(const o of MKP)o.g.visible=false;if(SNS.near||SNS.ask){SNS.near=null;SNS.ask=0;pillS()}SNS.sniff=0;return}
  const now=Date.now();if(Math.abs(now-mkAt)>15000){mkAt=now;buildMarks()}
  // 가까운 마킹만 그리기
  let n=0,near=null,nd=2.9;const hx=D.x+Math.sin(D.yaw)*.9,hz=D.z+Math.cos(D.yaw)*.9;
  for(const m of MARK){const q=Math.hypot(m.x-D.x,m.z-D.z);if(q>46)continue;const o=MKP[n]||mkSprite();n++;if(o.m!==m.w){o.m=m.w;o.s.material.map=avTex(m.w);o.s.material.needsUpdate=true}
    const rd=m.w===BAO_||SD.rd[m.id],k=(rd?.92:1.24)*cl(q/16,.80,1.9);o.g.visible=true;o.g.position.set(m.x,0,m.z);o.s.position.y=1.15+k*.62+(rd?0:.10*Math.sin(T0*3+m.x));o.s.scale.set(k*.842,k,1);o.s.material.opacity=(rd?.78:1)*cl((46-q)/8);if(!rd&&q<16&&Math.random()<dt*1.6)spawn('scent',m.x+rr(.5),.35,m.z+rr(.5),rr(.12),.55,rr(.12),1.5,.5);
    const h=Math.min(Math.hypot(m.x-hx,m.z-hz),q);if(h<nd&&!D.climb&&D.y<.4){nd=h;near=m}}
  for(let i=n;i<MKP.length;i++)MKP[i].g.visible=false;
  if(SNS.sniff>0){SNS.sniff-=dt;D.headX+=(.95+.06*Math.sin(T0*16)-D.headX)*damp(12,dt);if(SNS.sniff<=0&&SNS.tgt){const t=SNS.tgt;SNS.tgt=null;openOne(t)}}
  if(D.busy||SNS.sniff>0)near=null;const a0=SNS.ask;if(SNS.ask>0){SNS.ask=Math.max(0,SNS.ask-dt);if(SNS.ax!=null&&(Math.hypot(D.x-SNS.ax,D.z-SNS.az)>3.5||D.climb||D.hop))SNS.ask=0}if(near!==SNS.near||(a0>0)!==(SNS.ask>0)||SNS.ask>0&&!SNS.pill){SNS.near=near;pillS()}
  // 바오 글에 달린 댓글 알림
  if((SNS.t-=dt)<0){SNS.t=1;badge();if(T0>SNS.toastAt)for(const L of[...SD.p.map(p=>p.c),...Object.values(SD.cm)]){const c=L.find(c=>c.at<=now&&!c.s&&c.w!==BAO_);if(c){c.s=1;SNS.toastAt=T0+5;toast(`${DOGS[c.w][0]}: ${c.tx}`,'#ffe9c4');saveS();break}}}
}
const unread=()=>{const n=Date.now();let k=0;for(const p of SD.p)for(const c of p.c||[])if(c.at<=n&&c.w!==BAO_&&!c.v)k++;for(const id in SD.cm)for(const c of SD.cm[id])if(c.at<=n&&c.w!==BAO_&&!c.v)k++;return k};
const badge=()=>{const k=unread(),b=$('snsN');b.hidden=!k;b.textContent=k>9?'9+':k};
/* ---------- 아래쪽 알약 버튼: 글 남기기, 냄새 맡기 ---------- */
function avEl(w,z=44){const e=document.createElement('i');e.className='av';e.style.cssText=`width:${z}px;height:${z}px;background-image:url("${SNS_IMG.av}");background-position:${w%5*25}% ${(w/5|0)*25}%`;return e}
const ga=n=>{const c=n.charCodeAt(n.length-1)-44032;return c>=0&&c%28?n+'이':n};
function pillS(){const b=$('snsP');SNS.pill=SNS.ask>0?'w':SNS.near?'s'+SNS.near.id:'';b.hidden=!SNS.pill;document.body.classList.toggle('pil',!!SNS.pill);if(!SNS.pill)return;b.textContent='';if(SNS.ask>0){const i=document.createElement('i');i.className='av';i.style.cssText=`width:44px;height:44px;background-size:cover;background-image:url("${SNS.snap.img}")`;b.append(i,'여기에 글 남기기')}else b.append(avEl(SNS.near.w),SNS.near.w===BAO_?'내 글 보기':`${ga(DOGS[SNS.near.w][0])} 글 보기`)}
function pillGo(){if(SNS.ask>0){openW();return}const m=SNS.near;if(!m||SNS.sniff>0||D.air)return;joyOff();D.wantSit=false;D.v*=.2;SNS.tgt=m.id;SNS.sniff=.95;const a=Math.atan2(m.x-D.x,m.z-D.z);if(Math.hypot(m.x-D.x,m.z-D.z)>.6)D.yaw+=angd(a-D.yaw)*.5;sfx('sniff');SNS.near=null;pillS()}
function snsTap(e){                                         // 말풍선을 직접 눌러도 됨
  if(state!=='play'||mode!=='free'||rpgOn)return false;for(const m of MARK){const q=Math.hypot(m.x-D.x,m.z-D.z);if(q>26)continue;va.set(m.x,1.8,m.z).project(CAM);if(va.z>1)continue;const x=(va.x+1)/2*innerWidth,y=(1-va.y)/2*innerHeight;if(Math.hypot(e.clientX-x,e.clientY-y)<34){if(SNS.near&&SNS.near.id===m.id)pillGo();else say('가까이 가서 맡아요');return true}}return false}
/* ---------- 친구가 산책 중에 직접 마킹 ---------- */
function friendMark(f){const i=FR.indexOf(f),d=f.D,t=Date.now(),u=new Set(SD.live.filter(p=>p.w===i).map(p=>p.k)),K=LIVE_T[i].map((_,k)=>k).filter(k=>!u.has(k)),x=d.x-Math.sin(d.yaw)*.4,z=d.z-Math.cos(d.yaw)*.4;SD.live.push({w:i,k:K.length?K[Math.floor(Math.random()*K.length)]:Math.floor(Math.random()*6),x:+x.toFixed(1),z:+z.toFixed(1),pl:placeOf(x,z,f.s.reg),t});saveS();SNS.last=f;mkAt=0;fSay(f,`${f.s.n}${f.s.ga} 글을 남겼어요`)}
/* ---------- 화면 ---------- */
const el=(t,c,...k)=>{const e=document.createElement(t);if(c)e.className=c;e.append(...k.filter(q=>q!=null));return e},ic=p=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.innerHTML=p;return s};
const IC={paw:'<g fill="currentColor"><ellipse cx="12" cy="16" rx="5" ry="4.2"/><ellipse cx="5" cy="11" rx="2" ry="2.7"/><ellipse cx="9.4" cy="6.6" rx="2.1" ry="2.9"/><ellipse cx="14.6" cy="6.6" rx="2.1" ry="2.9"/><ellipse cx="19" cy="11" rx="2" ry="2.7"/></g>',talk:'<path d="M4 5h16v11H11l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>'};
function openSns(m){if(!SNS.open){SNS.open=true;try{history.pushState({sns:1},'')}catch(e){}if(state==='play'){paused=true;joyOff();hush()}}SNS.mode=m;show('sns',true);$('snsP').hidden=true;drawS();$('snsC').scrollTop=0}
const openOne=id=>{SNS.one=id;SD.rd[id]=1;const k=Object.keys(SD.rd);if(k.length>300)delete SD.rd[k[0]];saveS();SNS.ex={[id]:1};openSns('one')},openW=()=>{SNS.ask=0;openSns('write')};
function closeS(back){if(!SNS.open)return;if(back!==1)try{if(history.state&&history.state.sns){SNS.pop=(SNS.pop||0)+1;history.back()}}catch(e){}if(SNS.mode==='write'&&SNS.snap&&state==='play'){SNS.ask=8;SNS.ax=D.x;SNS.az=D.z}if(document.activeElement)document.activeElement.blur();SNS.open=false;show('sns',false);if(state==='play'&&$('menu').hidden)paused=false;SNS.pill='';mkAt=0;badge();scrollTo(0,0);if(state==='title')upApply()}
const photo=p=>{if(p.w===BAO_){if(!SI[p.id])return null;const i=el('img','ph');i.src=SI[p.id];i.alt='바오가 마킹하는 사진';return i}if(p.ph<0)return null;const e=el('div','ph');e.setAttribute('role','img');e.setAttribute('aria-label',`${DOGS[p.w][0]} 사진`);e.style.cssText=`background-image:url("${SNS_IMG.ph}");background-size:400% 400%;background-position:${p.ph%4*33.333}% ${(p.ph/4|0)*33.333}%`;return e};
function commEl(c){const a=el('div','cm',avEl(c.w,34),el('div','',el('b','',DOGS[c.w][0]),el('span','ut',c.tx)));return a}
function card(p){
  const now=Date.now(),L=comms(p),vis=L.filter(c=>c.at<=now),wait=L.find(c=>c.at>now&&c.at-now<7000),ex=SNS.ex[p.id],a=el('article','post');a.dataset.id=p.id;
  for(const c of vis)if(!c.v&&c.w!==BAO_&&(p.w===BAO_||SD.cm[p.id])){c.v=c.s=1;SNS.dirty=true}
  a.append(el('header','',avEl(p.w,46),el('div','',el('b','',DOGS[p.w][0],el('small','',DOGS[p.w][1])),el('small','',`${PLACE[p.pl]}, ${ago(p.t)}`)),p.w===BAO_?delB(p):null));
  const ph=photo(p);if(ph)a.append(ph);a.append(el('p','ut',p.tx));
  const lk=el('button','lk'+(SD.like[p.id]?' on':''),ic(IC.paw),String(likes(p)));lk.setAttribute('aria-pressed',!!SD.like[p.id]);lk.setAttribute('aria-label',`좋아요 ${likes(p)}`);lk.onclick=()=>{if(SD.like[p.id])delete SD.like[p.id];else{SD.like[p.id]=1;sfx('pet')}saveS();lk.classList.toggle('on',!!SD.like[p.id]);lk.setAttribute('aria-pressed',!!SD.like[p.id]);lk.lastChild.textContent=likes(p)};
  const cb=el('button','lk',ic(IC.talk),vis.length?`댓글 ${vis.length}`:'댓글 달기');cb.onclick=()=>{if(SNS.mode==='one')return;SNS.ex[p.id]=!ex;redo(p)};a.append(el('div','ac',lk,cb));
  if(ex){const b=el('div','cms'),cl_=el('div','cl');fillC(cl_,vis,wait);b.append(cl_);
    const f=el('form','in'),i=el('input');i.type='text';i.maxLength=60;i.placeholder=p.w===BAO_?'답글 쓰기':`${DOGS[p.w][0]}에게 한마디`;i.setAttribute('aria-label','댓글');i.enterKeyHint='send';i.autocomplete='off';const s=el('button','','등록');f.append(i,s);f.onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(!t)return;addC(p,t);i.value='';SNS.ex[p.id]=1;freshC(p);sfx('coin')};i.onfocus=()=>setTimeout(()=>f.scrollIntoView({block:'center',behavior:'smooth'}),260);b.append(f);a.append(b)}
  return a}
const fillC=(b,vis,wait)=>{b.textContent='';for(const c of vis)b.append(commEl(c));if(wait)b.append(el('p','wt',`${josa(DOGS[wait.w][0],'이','가')} 킁킁 맡는 중...`))},
  freshC=p=>{const o=$('snsC').querySelector(`[data-id="${p.id}"]`),b=o&&o.querySelector('.cl');if(!b)return;const now=Date.now(),L=comms(p),vis=L.filter(c=>c.at<=now);for(const c of vis)if(!c.v&&c.w!==BAO_){c.v=c.s=1;SNS.dirty=true}fillC(b,vis,L.find(c=>c.at>now&&c.at-now<7000));const k=o.querySelectorAll('.lk');k[0].lastChild.textContent=likes(p);k[1].lastChild.textContent=vis.length?`댓글 ${vis.length}`:'댓글 달기';if(SNS.dirty){SNS.dirty=false;saveS();badge()}};   // 입력칸은 그대로 두고 댓글만 새로
const redo=p=>{const o=$('snsC').querySelector(`[data-id="${p.id}"]`);if(!o)return;const v=o.querySelector('input'),t=v&&v.value,fo=v&&document.activeElement===v,n=card(findPost(p.id)||p);o.replaceWith(n);const i=n.querySelector('input');if(i&&t)i.value=t;if(i&&fo)i.focus({preventScroll:true});if(SNS.dirty){SNS.dirty=false;saveS();badge()}};
function delB(p){const b=el('button','del','지우기');let k=0;b.onclick=()=>{if(!k){k=1;b.textContent='정말 지울까요?';b.classList.add('on');setTimeout(()=>{k=0;b.textContent='지우기';b.classList.remove('on')},3500);return}SD.p=SD.p.filter(q=>q.id!==p.id);delete SI[p.id];delete SD.cm[p.id];saveS();saveI();mkAt=0;if(SNS.mode==='one')SNS.mode='list';drawS()};return b}
function addC(p,t){                                         // 내가 댓글을 달면 그 강아지가 답함
  const now=Date.now(),L=p.w===BAO_?p.c:(SD.cm[p.id]=SD.cm[p.id]||[]);L.push({w:BAO_,tx:t,at:now,v:1,s:1});
  const last=comms(p).filter(c=>c.w!==BAO_&&c.at<=now).pop(),who=p.w===BAO_?(last?last.w:8):p.w,K=catsOf(t),m=K.flatMap(i=>REPLY[i][1]).filter(s=>+s.slice(0,s.indexOf(':'))===who),had=new Set(comms(p).map(c=>c.tx)),any=a=>{const f=a.filter(s=>!had.has(s.slice(s.indexOf(':')+1)));return f.length?f[Math.floor(Math.random()*f.length)]:null},src=any(m)||(K.length?any(genOf(K[0],who)):null)||any([REPLY_BACK[who]])||any(REPLY_ANY.filter(s=>+s.slice(0,s.indexOf(':'))===who))||'';
  if(src&&!L.some(c=>c.w===who&&c.at>now&&p.w!==BAO_))L.push({w:who,tx:src.slice(src.indexOf(':')+1),at:now+4000+Math.random()*3500});const k=Object.keys(SD.cm);if(k.length>60)delete SD.cm[k[0]];saveS()}
function addPost(t){const s=SNS.snap,id='b'+s.t;const p={id,w:BAO_,tx:t,x:+s.x.toFixed(1),z:+s.z.toFixed(1),pl:placeOf(s.x,s.z,s.r),t:Date.now(),c:repliesFor(t),lk:6+Math.floor(Math.random()*16)};SD.p=SD.p.filter(q=>q.id!==id);SD.p.push(p);if(s.img){SI[id]=s.img;saveI()}if(!saveS())setTimeout(()=>say('폰 저장 공간이 모자라요'),300);SNS.snap=null;mkAt=0;return p}
function drawS(){
  const c=$('snsC');c.textContent='';const m=SNS.mode;for(const b of document.querySelectorAll('[data-s]'))b.setAttribute('aria-selected',m==='list'&&b.dataset.s===SNS.tab);
  const fin=()=>{const play=state==='play';const b=el('button','wr',play?'여기에 글 쓰기':'산책하러 가기');b.onclick=()=>{closeS();if(!play){start('free');return}if(D.climb||D.wet||D.busy||D.air){say(D.climb?'내려가서 해요':D.wet?'물 밖에서 해요':'조금 이따 해요');return}SNS.auto=true;potty('pee');if(D.busy!=='pee')SNS.auto=false};return b};
  if(m==='write'){const s=SNS.snap;if(!s){SNS.mode='list';drawS();return}const w=el('div','wrt'),im=el('img');im.src=s.img;im.alt='방금 찍은 사진';const ta=el('textarea');ta.maxLength=100;ta.rows=3;ta.placeholder='여기 지나간 기분을 적어 보세요';ta.setAttribute('aria-label','글');ta.value=SNS.txt||'';const ct=el('small','ct'),go=el('button','go','등록'),no=el('button','','안 쓸래요'),up=()=>{SNS.txt=ta.value;ct.textContent=`${ta.value.length}/100`;go.disabled=!ta.value.trim()};ta.oninput=up;
    go.onclick=()=>{const t=ta.value.trim();if(!t)return;const p=addPost(t);SNS.txt='';sfx('rare');openOne(p.id)};no.onclick=()=>{SNS.snap=null;closeS()};
    const P_=placeOf(s.x,s.z,s.r),S=[...(SUGG[P_]||[]),...SUGG.any.slice().sort(()=>Math.random()-.5)].slice(0,4),ch=el('div','chs',...S.map(t=>{const b=el('button','',t);b.onclick=()=>{ta.value=t;up()};return b}));
    w.append(el('header','',avEl(BAO_,46),el('div','',el('b','','바오'),el('small','',PLACE[P_]))),el('div','two_',im,el('div','',ta,ct)),el('div','row',go,no),el('p','hd','뭐라고 쓸지 모르겠으면 골라 보세요'),ch);c.append(w);up();return}
  if(m==='one'){const p=findPost(SNS.one);if(!p){SNS.mode='list';drawS();return}c.append(card(p));const b=el('button','wr','동네 글 더 보기');b.onclick=()=>{SNS.mode='list';SNS.tab='all';drawS();c.scrollTop=0};c.append(b)}
  else{const L=SNS.tab==='me'?SD.p.slice().reverse():allPosts();c.append(fin());if(!L.length)c.append(el('p','emp',SNS.tab==='me'?'아직 바오 글이 없어요. 산책하다가 쉬를 하면 글을 쓸 수 있어요.':'아직 글이 없어요.'));for(const p of L)c.append(card(p));c.append(el('p','emp','바오 글은 이 폰에만 저장돼요. 글은 60개, 사진은 최근 30장까지 남아요. 다른 강아지들 글은 AI가 썼어요.'))}
  if(SNS.dirty){SNS.dirty=false;saveS();badge()}}
setInterval(()=>{if(!SNS.open||SNS.mode==='write')return;const now=Date.now();for(const id in SNS.ex){if(!SNS.ex[id])continue;const p=findPost(id);if(!p)continue;const L=comms(p);if(L.some(c=>Math.abs(c.at-now)<1300||c.at-7000<now&&c.at-7000>now-1300))freshC(p)}},1000);
function snsMap(x,X,Z){for(const m of MARK){const me=m.w===BAO_;if(!me&&SD.rd[m.id])continue;x.fillStyle=me?'#fff':'#ffe04a';x.strokeStyle='#7a5a10';x.lineWidth=1.5;x.beginPath();x.arc(X(m.x),Z(m.z),3.6,0,7);x.fill();x.stroke()}}
function snsInit(){spots();$('snsB').onclick=()=>{audio();tidyCm();const nw=Date.now(),o=Object.keys(SD.cm).find(id=>SD.cm[id].some(c=>c.at<=nw&&c.w!==BAO_&&!c.v)),my=SD.p.some(p=>p.c.some(c=>c.at<=nw&&c.w!==BAO_&&!c.v));if(o&&!my&&findPost(o)){openOne(o);return}SNS.tab=my?'me':'all';SNS.ex={};if(SNS.tab==='me')for(const p of SD.p)if(p.c.some(c=>c.at<=nw&&!c.v&&c.w!==BAO_))SNS.ex[p.id]=1;openSns('list')};$('snsX').onclick=()=>closeS();addEventListener('popstate',()=>{if(SNS.pop>0){SNS.pop--;if(SNS.open&&!(history.state&&history.state.sns))try{history.pushState({sns:1},'')}catch(e){}return}if(SNS.open&&!(history.state&&history.state.sns))closeS(1)});$('snsP').onclick=()=>{audio();pillGo()};for(const b of document.querySelectorAll('[data-s]'))b.onclick=()=>{SNS.tab=b.dataset.s;SNS.mode='list';drawS();$('snsC').scrollTop=0};
  $('sns').addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='Escape'&&!e.isComposing)closeS()});badge();window.addEventListener('keydown',e=>{if(SNS.open&&e.code==='Escape'){e.stopImmediatePropagation();closeS()}},true)}
}
