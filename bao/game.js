'use strict';
if(!window.THREE)document.getElementById('load').textContent='인터넷 연결을 확인하고 새로고침해 주세요';
else{
/* ========== 1. 바오 몸 설계 (좌표: y 위, z 앞, x 바오의 왼쪽 / 단위 1 = 약 10cm) ========== */
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const HC=[0,2.02,.98];                                   // 머리 중심
const H=(x,y,z)=>[HC[0]+x,HC[1]+y,HC[2]+z];
const BONES={};                                           // 이름 -> {p:부모, a:시작, b:끝}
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
uniform vec3 uLagP[NB],uLagL[NB],uLagA[NB]; uniform float uN,uBreath,uTime,uLenMul,uJaw; uniform vec4 uTouch;
varying vec3 vRest,vN,vW,vTip,vRoot,vRN; varying vec4 vF; varying float vT;
void main(){
  float t=aLayer/uN; vT=t; vRest=position; vRN=normal; vTip=aTip; vRoot=aRoot; vF=aFur;
  mat4 bx=getBoneMatrix(skinIndex.x),by=getBoneMatrix(skinIndex.y),bz=getBoneMatrix(skinIndex.z),bw=getBoneMatrix(skinIndex.w);
  mat4 sm=skinWeight.x*bx+skinWeight.y*by+skinWeight.z*bz+skinWeight.w*bw; sm=bindMatrixInverse*sm*bindMatrix;
  mat4 M=modelMatrix*sm; mat3 R=mat3(M);
  vec3 n=normalize(R*normal), c=R*aComb;
  vec3 P=(M*vec4(position+normal*max(0.,aFur.w)*uBreath+vec3(0.,-.085,-.03)*uJaw*max(0.,-aFur.w),1.)).xyz;
  int b=int(skinIndex.x+.5); vec3 lag=uLagL[b]+cross(uLagA[b],P-uLagP[b]);
  b=int(skinIndex.y+.5); lag=mix(lag,uLagL[b]+cross(uLagA[b],P-uLagP[b]),skinWeight.y/(skinWeight.x+skinWeight.y+1e-4));
  float L=aFur.x*uLenMul,t2=t*t;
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
const clothVert=furVert.replace('attribute float aLayer; ','').replace('float t=aLayer/uN; vT=t;','float t=.0; vT=t;').replace('P+=off*L;','P+=off*L+n*uOut;').replace('uniform float uN,','uniform float uOut,uN,');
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
const $=i=>document.getElementById(i),cv=$('c');
let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch(e){$('load').textContent='이 브라우저에서는 3D 화면을 열 수 없어요. 크롬으로 열어 주세요.';throw e}
let DPR=Math.min(devicePixelRatio||1,2);R.setPixelRatio(DPR);
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const HAZE='#d5ebdc',SC=new THREE.Scene();SC.fog=new THREE.Fog(HAZE,24,92);
const CAM=new THREE.PerspectiveCamera(38,1,.1,190);
const SUN=V(.52,.74,.42).normalize(),FIELD=30;              // FIELD: 울타리 반지름
const lin=(h,t='srgb')=>new THREE.Color(h);
const canvasTex=(w,h,draw,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8}return t};
SC.add(new THREE.HemisphereLight('#e3f2ff','#a3bd78',1.75));
const DL=new THREE.DirectionalLight('#fff0d6',3);DL.castShadow=true;DL.shadow.mapSize.set(1024,1024);DL.shadow.radius=5;DL.shadow.bias=-.002;
Object.assign(DL.shadow.camera,{left:-3.4,right:3.4,top:3.8,bottom:-3.4,near:1,far:22});SC.add(DL,DL.target);

// 하늘 + 뭉게구름
const SKY=new THREE.Mesh(new THREE.SphereGeometry(150,32,20),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,depthWrite:false,map:canvasTex(1024,512,(x,w,h)=>{
  const l=x.createLinearGradient(0,0,0,h);l.addColorStop(0,'#4fa9e0');l.addColorStop(.32,'#93d0ee');l.addColorStop(.47,'#cfeaf0');l.addColorStop(.505,HAZE);l.addColorStop(1,HAZE);x.fillStyle=l;x.fillRect(0,0,w,h);
  for(let i=0;i<15;i++){const cx=rnd()*w,cy=h*(.20+rnd()*.20),s=20+rnd()*34;for(let j=0;j<16;j++){const px=cx+(rnd()-.5)*s*4.2,py=cy-rnd()*s*.8*(1-Math.abs(px-cx)/(s*2.3)),r=s*(.35+rnd()*.5);
    for(const ox of[-w,0,w]){const g=x.createRadialGradient(px+ox,py,0,px+ox,py,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(px+ox-r,py-r,2*r,2*r)}}}
})}));SC.add(SKY);
const TH={uStone:{value:0},uTint:{value:new THREE.Color(1,1,1)},uLava:{value:0},uTT:{value:0}};

// 땅: 잔디 무늬 + 흙길
const PATH=`float pw(vec2 p){float r=length(p),a=atan(p.y,p.x);return 1.-smoothstep(1.25,1.95,abs(r-18.5-1.6*sin(a*3.)-.8*sin(a*7.+1.)));}`;
const pathAt=(x,z)=>{const r=Math.hypot(x,z),a=Math.atan2(z,x);return Math.abs(r-18.5-1.6*Math.sin(a*3)-.8*Math.sin(a*7+1))<2.1};
{
  const t=canvasTex(512,512,(y)=>{y.fillStyle='#6f9a48';y.fillRect(0,0,512,512);
    for(let i=0;i<15000;i++){const a=rnd()*512,b=rnd()*512,h=5+rnd()*11,s=rnd();y.strokeStyle=`hsl(${80+rnd()*18} ${34+rnd()*14}% ${29+s*24}% / .65)`;y.lineWidth=1+rnd();for(const ox of[0,-512])for(const oy of[0,512]){y.beginPath();y.moveTo(a+ox,b+oy);y.lineTo(a+ox+(rnd()-.5)*5,b+oy-h);y.stroke()}}},64);
  const m=new THREE.MeshLambertMaterial({map:t});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,TH);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=vec2(position.x,-position.y);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vG;uniform float uStone,uLava,uTT;uniform vec3 uTint;\n'+PATH+'float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}')
     .replace('#include <map_fragment>','#include <map_fragment>\nfloat big=ns(vG*.16)*.6+ns(vG*.5)*.4; diffuseColor.rgb*=.82+.36*big; float pz=clamp(pw(vG)+(ns(vG*3.)-.5)*.35*step(.02,pw(vG)),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.41,.25)*(.80+.30*ns(vG*5.)+.16*hs(floor(vG*22.))),smoothstep(.25,.8,pz));\n if(uStone>.5){vec2 q=vG*.42;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));float h=hs(i);vec3 st=vec3(.30,.31,.36)*(.72+.42*h)*(.80+.30*ns(vG*3.));st*=.35+.65*smoothstep(.015,.07,e);float mo=smoothstep(.55,.8,ns(vG*.45+7.));st=mix(st,st*vec3(.65,.95,.60),mo*.6*(1.-uLava));float cr=1.-smoothstep(.0,.07,abs(ns(vG*.55)-.5));st=mix(st,vec3(1.6,.42,.06)*(.8+.3*sin(uTT*2.+vG.x)),cr*uLava);diffuseColor.rgb=st;} diffuseColor.rgb*=uTint;');
  };
  const f=new THREE.Mesh(new THREE.CircleGeometry(130,64),m);f.rotation.x=-Math.PI/2;f.receiveShadow=true;SC.add(f);
}
// 잔디 잎: 바오 주변만 따라다니며 그리는 진짜 풀
const GR={uC:{value:new THREE.Vector2()},uT:{value:0},uDog:{value:V(0,0,0)},uFogC:{value:new THREE.Color(HAZE)}},GSIZE=30;
let grass;{
  const g=new THREE.InstancedBufferGeometry(),N=8500,o=new Float32Array(N*4);
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,-.72,.5,0,.72,.5,0,0,1,0],3));g.setIndex([0,1,2,2,1,3,2,3,4]);
  for(let i=0;i<N;i++){o[4*i]=rnd()*GSIZE;o[4*i+1]=rnd()*GSIZE;o[4*i+2]=rnd();o[4*i+3]=rnd()}
  g.setAttribute('aO',new THREE.InstancedBufferAttribute(o,4));
  grass=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:GR,vertexShader:`attribute vec4 aO;uniform vec2 uC;uniform float uT;uniform vec3 uDog;varying float vH,vR,vF;varying vec2 vS;${PATH}
void main(){float S=${GSIZE}.;vec2 w=mod(aO.xy-uC+S*.5,S)-S*.5+uC;vec2 d=w-uC;float e=1.-smoothstep(S*.34,S*.49,length(d));
float h=(.17+.21*aO.z)*e*(1.-smoothstep(.02,.35,pw(w)))*(1.-smoothstep(30.,30.6,length(w))*.3);h*=step(.05,h);float a=aO.w*6.283;vec2 s=vec2(cos(a),sin(a));float t=position.y;
vec2 q=w-uDog.xz;float k=exp(-dot(q,q)*.75)*(1.-smoothstep(.0,.9,uDog.y));h*=1.-.62*k;
vec2 b=s.yx*vec2(1.,-1.)*(.10+.16*fract(aO.z*7.3))+vec2(sin(uT*1.7+w.x*.7+w.y*.4),cos(uT*1.3+w.y*.6))*.055+normalize(q+1e-3)*k*.30;
vec3 p=vec3(w.x+s.x*position.x*.021+b.x*t*t,h*t,w.y+s.y*position.x*.021+b.y*t*t);vH=t;vR=aO.z;vS=w;vec4 m=viewMatrix*vec4(p,1.);vF=-m.z;gl_Position=projectionMatrix*m;}`,
   fragmentShader:`varying float vH,vR,vF;varying vec2 vS;uniform vec3 uFogC;void main(){vec3 c=mix(vec3(.10,.19,.035),mix(vec3(.33,.50,.10),vec3(.50,.60,.16),vR),vH);c*=.85+.25*vR;c=mix(c,uFogC,smoothstep(24.,92.,vF));gl_FragColor=vec4(c,1.);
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
const HIT=[],TREE=[];                                               // 부딪히는 것들 {x,z,r}
// 나무
{
  const spots=[];
  for(const[x,z]of[[-9,-9],[11,7],[-12,9],[7,-24],[-24,-2],[24,-8]]){spots.push([x,z,.85+rnd()*.25]);HIT.push({x,z,r:1.35})}const inner=spots.length;
  for(let i=0;i<26;i++){const a=i/26*6.283+rnd()*.15,r=37+rnd()*20;spots.push([Math.cos(a)*r,Math.sin(a)*r,.95+rnd()*.5])}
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
  const sh=canvasTex(128,128,(x)=>{for(let i=0;i<60;i++){const a=rnd()*6.28,r=Math.sqrt(rnd())*42,s=10+rnd()*10,g=x.createRadialGradient(64+Math.cos(a)*r,64+Math.sin(a)*r,0,64+Math.cos(a)*r,64+Math.sin(a)*r,s);g.addColorStop(0,'rgba(20,45,20,.22)');g.addColorStop(1,'rgba(20,45,20,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}});
  const sg=new THREE.PlaneGeometry(17,17);sg.rotateX(-Math.PI/2);inst(sg,new THREE.MeshBasicMaterial({map:sh,transparent:true,depthWrite:false}),6,(o,i)=>{o.position.set(spots[i][0]-6.5,.012+i*.001,spots[i][1]-5.2);o.rotation.y=i});
}
// 낮은 울타리
{
  const N=112,w=6.283*(FIELD+.6)/N,bx=(x,y,z,a,b,c,col)=>{const g=new THREE.BoxGeometry(a,b,c);g.translate(x,y,z);return[g,col]};
  const tip=x=>{const g=new THREE.ConeGeometry(.30,.36,4);g.rotateY(Math.PI/4);g.scale(1,1,.32);g.translate(x,3.18,0);return[g,'#fff8ea']};
  const L=[bx(0,1.05,-.1,w*1.03,.26,.10,'#e9ddc8'),bx(0,2.3,-.1,w*1.03,.26,.10,'#e9ddc8')];for(const x of[-w/4,w/4])L.push(bx(x,1.5,0,.42,3,.12,'#fff8ea'),tip(x));
  inst(merge(L),new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#6b655a'}),N,(o,i)=>{const a=i/N*6.283;o.scale.y=.74;o.position.set(Math.sin(a)*(FIELD+.6),0,Math.cos(a)*(FIELD+.6));o.rotation.y=a+Math.PI});
}
// 꽃, 언덕, 벤치
{
  const p=canvasTex(64,64,(x)=>{x.translate(32,32);for(let i=0;i<9;i++){x.rotate(6.283/9);x.fillStyle='#fff';x.beginPath();x.ellipse(0,-18,6.5,12,0,0,7);x.fill()}x.fillStyle='#f4b62c';x.beginPath();x.arc(0,0,9,0,7);x.fill()});
  const g=new THREE.PlaneGeometry(.30,.30);g.rotateX(-1.35);const cols=['#ffffff','#ffe07a','#ffb9c9','#fff3d0'];
  inst(g,new THREE.MeshBasicMaterial({map:p,alphaTest:.4,side:THREE.DoubleSide}),400,(o,i,c)=>{let x,z;do{const cx=Math.floor(i/16),a=cx*2.4,r=6+(cx*7.7)%22;x=Math.cos(a)*r+(rnd()-.5)*4.4;z=Math.sin(a)*r+(rnd()-.5)*4.4}while(pathAt(x,z)||Math.hypot(x,z)>FIELD-1);o.position.set(x,.28+rnd()*.16,z);o.rotation.y=rnd()*6.28;o.scale.setScalar(.6+rnd()*.6);c.set(cols[Math.floor(i/16)%4]);return 1});
  inst(new THREE.SphereGeometry(1,24,12),new THREE.MeshLambertMaterial({color:'#7fa65a'}),9,(o,i)=>{const a=i/9*6.283+.3;o.position.set(Math.cos(a)*88,-3,Math.sin(a)*88);o.scale.set(34+i%3*8,9+i%4*3,26)});
  const B_=(x,y,z,a,b,c,col,rx=0)=>{const g=new THREE.BoxGeometry(a,b,c);g.rotateX(rx);g.translate(x,y,z);return[g,col]},L=[];
  for(let i=0;i<4;i++)L.push(B_(0,3.6,-1.1+i*.72,11,.24,.58,i%2?'#b5793f':'#c08649'));for(let i=0;i<3;i++)L.push(B_(0,4.8+i*.95,-1.75-i*.16,11,.72,.22,i%2?'#b5793f':'#c08649',-.16));
  for(const x of[-4.4,4.4])L.push(B_(x,1.75,-1,.34,3.5,.34,'#4a4f4a'),B_(x,1.75,1,.34,3.5,.34,'#4a4f4a'),B_(x,5,-1.6,.34,3.6,.24,'#4a4f4a',-.16));
  const bm=new THREE.MeshLambertMaterial({vertexColors:true});seeThru(bm,SEET);const b=new THREE.Mesh(merge(L),bm);b.position.set(-3,0,-25);SC.add(b);for(const x of[-7,-4.5,-1.5,1])HIT.push({x,z:-25,r:1.7,b:1});
}
{ // 울타리 밖 들꽃
  const p=canvasTex(64,64,(x)=>{x.translate(32,32);for(let i=0;i<7;i++){x.rotate(6.283/7);x.fillStyle='#fff';x.beginPath();x.ellipse(0,-17,8,13,0,0,7);x.fill()}x.fillStyle='#f4b62c';x.beginPath();x.arc(0,0,9,0,7);x.fill()}),g=new THREE.PlaneGeometry(.34,.34);g.rotateX(-1.35);const cols=['#c9a6ff','#ffffff','#ffd0dc'];
  inst(g,new THREE.MeshBasicMaterial({map:p,alphaTest:.4,side:THREE.DoubleSide}),420,(o,i,c)=>{const q=Math.floor(i/14),a=q*2.39+(rnd()-.5)*.14,r=34+(q*5.3)%12+(rnd()-.5)*3.6;o.position.set(Math.cos(a)*r,.30+rnd()*.2,Math.sin(a)*r);o.rotation.y=rnd()*6.28;o.scale.setScalar(.7+rnd()*.7);c.set(cols[q%3]);return 1});
}
const PARK=new THREE.Group();for(const c of SC.children.slice())if(!c.isLight&&c!==DL.target&&c!==SKY&&!(c.geometry&&c.geometry.type==='CircleGeometry'))PARK.add(c);SC.add(PARK);
// 던전: 벽돌 벽, 기둥, 횃불
const DUN=new THREE.Group();DUN.visible=false;SC.add(DUN);const FLAME=[];
{
  const bt=canvasTex(256,256,(x)=>{x.fillStyle='#23242c';x.fillRect(0,0,256,256);for(let r=0;r<8;r++)for(let c=-1;c<5;c++){const h=rnd();x.fillStyle=`hsl(${225+h*20} ${8+h*6}% ${26+h*13}%)`;x.fillRect(c*64+(r%2)*32+2,r*32+2,60,28);x.fillStyle='rgba(255,255,255,.05)';x.fillRect(c*64+(r%2)*32+2,r*32+2,60,4)}},1);bt.repeat.set(22,2);
  const w=new THREE.Mesh(new THREE.CylinderGeometry(24,24,11,48,1,true),new THREE.MeshLambertMaterial({map:bt,side:THREE.BackSide}));w.position.y=5.5;DUN.add(w);
  const pg=merge([[(()=>{const g=new THREE.CylinderGeometry(.85,.95,8,10);g.translate(0,4,0);return g})(),'#6b6e7c'],[(()=>{const g=new THREE.BoxGeometry(2.4,.7,2.4);g.translate(0,.35,0);return g})(),'#5a5d6b'],[(()=>{const g=new THREE.BoxGeometry(2.3,.6,2.3);g.translate(0,8,0);return g})(),'#5a5d6b'],[(()=>{const g=new THREE.CylinderGeometry(.12,.07,1.1,8);g.translate(0,3.6,1.15);return g})(),'#6b4427']]);
  const I=new THREE.InstancedMesh(pg,new THREE.MeshLambertMaterial({vertexColors:true}),12),o=new THREE.Object3D(),ft=canvasTex(64,64,x=>{const g=x.createRadialGradient(32,36,2,32,32,31);g.addColorStop(0,'rgba(255,240,180,1)');g.addColorStop(.35,'rgba(255,160,50,.85)');g.addColorStop(1,'rgba(255,80,10,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
  for(let i=0;i<12;i++){const a=i/12*6.283;o.position.set(Math.sin(a)*21.6,0,Math.cos(a)*21.6);o.rotation.y=a+Math.PI;o.updateMatrix();I.setMatrixAt(i,o.matrix);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:ft,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));s.position.set(Math.sin(a)*20.4,4.5,Math.cos(a)*20.4);DUN.add(s);FLAME.push(s)}DUN.add(I);
}
/* ========== 5. 바오 조립 ========== */
let DOG=new THREE.Group();SC.add(DOG);let guest=false;             // guest: 지금 다루는 강아지가 바오가 아니라 친구
let B={},furU={uSun:{value:SUN},uSunC:{value:new THREE.Color(1,.93,.81).multiplyScalar(1.02)},uSky:{value:new THREE.Color(.66,.685,.72)},uGnd:{value:new THREE.Color(.53,.515,.47)},uN:{value:28},uDens:{value:1.28},uBreath:{value:0},uTime:{value:0},uLenMul:{value:1},uJaw:{value:0},uCloth:{value:0},uTouch:{value:new THREE.Vector4()},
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
function assemble(geo){
  const base=geo.base,NB=BN.length,at=(a,n)=>new THREE.Float32BufferAttribute(a,n);furGeo=geo.fur;
  for(const n of BN){const b=new THREE.Bone(),d=BONES[n],q=d.p?BONES[d.p].a:[0,0,0];b.position.set(d.a[0]-q[0],d.a[1]-q[1],d.a[2]-q[2]);b.userData.p0=b.position.clone();B[n]=b;(d.p?B[d.p]:DOG).add(b)}
  DOG.updateMatrixWorld(true);skel=new THREE.Skeleton(BN.map(n=>B[n]));
  const M=new THREE.ShaderMaterial({uniforms:furU,vertexShader:furVert,fragmentShader:furFrag,defines:{NB},transparent:true,depthWrite:true});
  const fur=new THREE.SkinnedMesh(furGeo,M);fur.frustumCulled=false;fur.bind(skel,new THREE.Matrix4());DOG.add(fur);
  if(!guest){clothU={...furU,uOut:{value:.098},uC1:{value:new THREE.Color()},uC2:{value:new THREE.Color()},uC3:{value:new THREE.Color()},uPat:{value:0},uMetal:{value:0}};
  const cg=new THREE.BufferGeometry();cg.setIndex(base.index);for(const k of['position','normal','skinIndex','skinWeight'])cg.setAttribute(k,base.attributes[k]);for(const k of['aFur','aComb','aTip','aRoot'])cg.setAttribute(k,furGeo.attributes[k]);
  CLOTH=new THREE.SkinnedMesh(cg,new THREE.ShaderMaterial({uniforms:clothU,vertexShader:clothVert,fragmentShader:clothFrag,defines:{NB},side:THREE.DoubleSide}));CLOTH.frustumCulled=false;CLOTH.visible=false;CLOTH.bind(skel,new THREE.Matrix4());DOG.add(CLOTH)}
  const sh=new THREE.SkinnedMesh(base,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));sh.castShadow=true;sh.frustumCulled=false;sh.bind(skel,new THREE.Matrix4());DOG.add(sh);
  setLayers(guest?10:30);
  const put=(g,m,b,p)=>{const o=new THREE.Mesh(g,m),a=BONES[b].a;o.position.set(p[0]-a[0],p[1]-a[1],p[2]-a[2]);B[b].add(o);return o};
  const std=(c,r,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:0,...o});
  // 눈
  const ec=document.createElement('canvas');ec.width=ec.height=128;{const x=ec.getContext('2d');x.fillStyle='#0d0806';x.fillRect(0,0,128,128);const g=x.createRadialGradient(64,64,6,64,64,40);g.addColorStop(0,'#050303');g.addColorStop(.5,'#080404');g.addColorStop(.62,'#1c0f09');g.addColorStop(.9,'#120a07');g.addColorStop(1,'#0d0705');x.fillStyle=g;x.fillRect(0,0,128,128)}
  const et=new THREE.CanvasTexture(ec);et.colorSpace=THREE.SRGBColorSpace;
  for(const s of[1,-1]){
    const e=EYE[s],G=new THREE.SphereGeometry(ER,32,24),P_=G.attributes.position,U=G.attributes.uv;for(let i=0;i<P_.count;i++)U.setXY(i,.5+P_.getX(i)/ER*.42,.5+P_.getY(i)/ER*.42);
    const o=put(G,new THREE.MeshPhysicalMaterial({map:et,roughness:.08,clearcoat:1,clearcoatRoughness:.03}),'head',e.c);
    const look=V(...e.n);look.x*=.55;look.y*=.4;o.lookAt(V(0,0,0));o.quaternion.setFromUnitVectors(V(0,0,1),look.normalize());
    const gl=new THREE.MeshBasicMaterial({color:'#fff'});const c1=new THREE.Mesh(new THREE.SphereGeometry(ER*.17,12,8),gl);c1.position.set(ER*.30,ER*.40,ER*.80);c1.scale.z=.35;const c2=new THREE.Mesh(new THREE.SphereGeometry(ER*.08,10,8),new THREE.MeshBasicMaterial({color:'#b9c9d4'}));c2.position.set(-ER*.28,-ER*.32,ER*.86);c2.scale.z=.35;o.add(c1,c2);
    const rimM=std('#1d1310',.6);
    const rm=put(new THREE.TorusGeometry(ER*.88,ER*.17,10,36),rimM,'head',e.c.map((v,i)=>v+[look.x,look.y,look.z][i]*ER*.50));rm.quaternion.copy(o.quaternion);LIDS.push(o,rm);
  }
  // 코: 윗변이 넓은 둥근 사각형 + 콧구멍
  {const G=new THREE.SphereGeometry(1,40,28),p=G.attributes.position,c=[];
    for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const q=Math.pow(Math.abs(x)**2.6+Math.abs(y)**2.6+Math.abs(z)**2.6,-1/2.6);x*=q;y*=q;z*=q;x*=1+.20*y;let dk=1;
      for(const s of[1,-1]){const d=Math.hypot((x-s*.46)/.8,(y+.12)/1.05,(z-.8)*.8);const h=Math.exp(-((d/.25)**2));z-=h*.42;dk*=1-h*.85}
      z-=Math.exp(-((x/.05)**2))*.10*(y<.35?1:0)*(z>0?1:0);const nz=(Math.sin(x*61+y*37)*Math.sin(y*71-x*23))*.006;
      p.setXYZ(i,x*.078,y*.062,(z+nz)*.060);c.push(dk,dk,dk)}
    G.setAttribute('color',at(c,3));G.computeVertexNormals();put(G,std('#4a3531',.42,{vertexColors:true}),'head',[NOSE[0],NOSE[1],NOSE[2]-.018])}
  // 입술선
  {const c=new THREE.CatmullRomCurve3(LIP.map(p=>V(p[0]-BONES.head.a[0],p[1]-BONES.head.a[1],p[2]-BONES.head.a[2]-.004)));const o=new THREE.Mesh(new THREE.TubeGeometry(c,24,.0062,8),std('#1b1213',.5));B.head.add(o);
   const p=lipPt(0),o2=put(new THREE.SphereGeometry(1,16,12),std('#1b1213',.5),'head',[p[0],p[1]-.004,p[2]-.004]);o2.scale.set(.030,.0105,.012)}
  // 벌린 입: 까만 입술 안에 분홍 혀
  {const p=lipPt(0);MOUTH=new THREE.Group();MOUTH.position.set(p[0]-BONES.head.a[0],p[1]-BONES.head.a[1]-.006,p[2]-BONES.head.a[2]+.002);B.head.add(MOUTH);
   const g=new THREE.SphereGeometry(1,24,16),a=new THREE.Mesh(g,std('#1a1012',.55)),b=new THREE.Mesh(g,std('#e58a92',.45));a.scale.set(.082,.058,.028);a.position.y=-.046;b.scale.set(.058,.050,.030);b.position.set(0,-.058,.013);MOUTH.add(a,b);MOUTH.visible=false}
  // 발바닥 젤리
  if(!guest){const pm=std('#2b2224',.7),pg=new THREE.SphereGeometry(1,18,12);for(const q of PADS)put(pg,pm,q.b,q.c).scale.set(...q.r)}
}
function build(){Object.assign(furU,{tS:{value:strandTex(512)},tC:{value:clumpTex(256,22)}});assemble(bodyGeo(.05))}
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
  const n2=n.clone().addScaledVector(d2,-n.dot(d2)/d2.lengthSq()).normalize(),C=[s*.255,0,fr?.58:-.78];
  return{i,s,fr,nm,l1:d1.length(),l2:d2.length(),sg:Math.sign(n.x),m1:basis(d1.normalize(),n).clone().transpose(),m2:basis(d2.normalize(),n2).clone().transpose(),
    C,off:vsub(c,C),p:V(C[0],0,C[2]),from:V(0,0,0),to:V(0,0,0),down:true,st:.5,step:0,sf:V(0,0,0),roll:0,ph:0};
});
let LEGS=mkLegs();
//        걸음 순서(왼뒤, 왼앞, 오른뒤, 오른앞), 땅에 닿는 비율, 발 드는 높이
const GAIT=[{o:[0,.25,.5,.75],b:.62,h:.17},                 // 걷기: 네 발이 하나씩 차례로
            {o:[0,.5,.5,1],b:.46,h:.24},                    // 빠른 걸음: 대각선 두 발씩
            {o:[0,.62,.13,1.50],b:.29,h:.36}];              // 달리기: 뒷발 둘 -> 앞발 둘, 공중에 뜨는 순간
const mkDog=()=>({x:0,z:0,y:0,vy:0,yaw:0,yr:0,v:0,acc:0,g:0,phase:0,air:false,crouch:0,land:0,sit:0,wantSit:false,bark:9,barks:0,jaw:0,pet:0,petV:0,shake:9,wag:.35,wagP:0,look:[0,0],lookTo:[0,0],lookAt:1.5,watch:null,blinkAt:1.6,blink:0,earAt:2.5,earT:9,earS:1,pant:0,happy:0,lean:0,tuck:0,lunge:0,headY:0,headX:0,bodyY:0,spin:false,act:null,stand:0,standW:0,standT:0,armed:false,twist:0,wa:0,wx:0,wy:0,thrust:0,busy:null,bt:0,pee:0,poo:0,ps:1,kick:0,gy:0,hang:0,per:0,bow:0,bowW:0,hop:null,out:false,leap:0,climb:null,cph:0,cdx:0,cdy:1,tailUp:0});let D=mkDog();
const ZERO=()=>({x:0,z:0,y:0,vy:0,v:0,yaw:0,yr:0,air:false,crouch:0,gy:0,hang:0,per:0,bow:0,bowW:0,hop:null,out:false,leap:0,climb:null,tuck:0,headX:0,headY:0});
const gl=(a,b,g)=>a+(b-a)*g,damp=(r,dt)=>1-Math.exp(-r*dt),angd=a=>{a%=6.28319;return a>Math.PI?a-6.28319:a<-Math.PI?a+6.28319:a};
const m4=new THREE.Matrix4(),m5=new THREE.Matrix4(),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),qc=new THREE.Quaternion(),qd=new THREE.Quaternion(),va=V(0,0,0),vb=V(0,0,0),vc=V(0,0,0),vd=V(0,0,0),ve=V(0,0,0),side=V(0,0,0),X1=V(1,0,0),Y1=V(0,1,0),Z1=V(0,0,1);
const neutral=(L,out,x=D.x,z=D.z,yaw=D.yaw)=>{
  const sx=L.C[0]*(1+(L.fr?0:.30)*D.sit+(L.fr?0:.28)*D.stand)*(1-.42*D.per),sz=L.C[2]+(L.fr?0:.40)*D.stand+(L.fr?-.19:.33)*D.sit+(L.fr?-.06:.26)*D.poo-(L.fr?0:.15)*Math.min(1,D.v/1.6)+(L.fr?.30:0)*D.bow,c=Math.cos(yaw),s=Math.sin(yaw);
  return out.set(x+sx*c+sz*s,0,z-sx*s+sz*c)};
let onStep=()=>{};
function legsPlan(dt){
  const v=Math.abs(D.v),g=D.g,i=g<1?0:1,k=g-i,A=GAIT[i],Bg=GAIT[i+1],beta=gl(A.b,Bg.b,k),h=gl(A.h,Bg.h,k);
  const f=Math.min(5.2,Math.max(1.25,beta*v/.66)),mv=v>.14&&!D.air;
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
        if(neutral(L,va).distanceTo(L.p)>.62){L.down=false;L.from.copy(L.p)}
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
    if(D.armed){vc.set(L.s*.075,L.s>0?.02:-.17,-.07).applyQuaternion(WPN.quaternion).add(WPN.position)}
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
function weaponPose(){
  if(!D.armed)return;
  // 입: 옆으로 물기. wa(-1~1)에 따라 날이 앞쪽으로 살짝 기욺
  mp.set(0,HC[1]+MY-.045,HC[2]+.44).sub(ve.set(...BONES.head.a));B.head.localToWorld(mp);
  B.head.getWorldQuaternion(mq);mq.multiply(qd.setFromAxisAngle(Y1,-.30-D.thrust*1.15)).multiply(qb.setFromAxisAngle(Z1,-1.5708));
  // 앞발: 어깨 앞에서 wx 각도로(뒤로 젖힘 -, 앞으로 내려침 +), wa 만큼 옆으로 눕힘
  B.chest.localToWorld(pp.set(0,-.10,.62));qa.setFromAxisAngle(Y1,D.yaw+D.wy);
  pq.copy(qa).multiply(qd.setFromAxisAngle(Z1,D.wa)).multiply(qb.setFromAxisAngle(X1,D.wx));
  ve.set(0,Math.cos(D.wx-.35)*.30-.04,.30+Math.sin(cl(D.wx,-.6,1.7))*.34).applyQuaternion(qa);pp.add(ve);
  const k=ss(.25,.75,D.stand);WPN.position.lerpVectors(mp,pp,k);WPN.quaternion.slerpQuaternions(mq,pq,k);WPN.updateMatrixWorld(true);
}

/* ========== 8. 몸: 걷기·달리기·점프·앉기·짖기·쓰다듬기를 부드럽게 섞기 ========== */
let earV={L:[0,0],R:[0,0]};
const FENCE=FIELD+.6,OUTR=46;                              // 울타리 반지름, 바깥 들판 끝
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
  const m=inp.m;let want=0,turn=0;
  if(m>.06){
    const a=angd(Math.atan2(inp.x,inp.z)-D.yaw),w=m<.72?gl(1.3,3.0,(m-.06)/.66):gl(3.0,7.6,ss(.72,.97,m));
    want=w*(D.moveK||1)*(Math.abs(a)>1.9?.28:1-.45*ss(.5,1.9,Math.abs(a)));turn=cl(a*7,-1,1)*gl(5.2,3.4,cl(D.v/7.6));
    if(Math.abs(a)<.12)turn=a*8;D.wantSit=false}
  if(D.sit>.25||D.busy)want=0;if(D.leap){want=D.leap;turn*=.3}
  if(D.hop){want=D.v=D.hop.v;turn=cl(angd(D.hop.yaw-D.yaw)*9,-5,5)}
  const pv=D.v;D.v+=cl(want-D.v,-(m>.06?11:13)*dt,8.5*dt);D.acc+=((D.v-pv)/Math.max(dt,.001)-D.acc)*damp(9,dt);
  D.yr+=(turn-D.yr)*damp(13,dt);D.yaw+=D.yr*dt;
  D.g+=((D.v<3.1?0:D.v<5.2?ss(3.1,3.9,D.v):1+ss(5.2,6.3,D.v))-D.g)*damp(9,dt);
  D.x+=Math.sin(D.yaw)*D.v*dt;D.z+=Math.cos(D.yaw)*D.v*dt;
  const ox=D.x,oz=D.z,r=Math.hypot(D.x,D.z)||.01;let lim=D.arena||(D.out?OUTR:FENCE-2.1),lo=!D.arena&&D.out?FENCE+1.55:0;if(D.hop&&(D.air||D.crouch>0)){lim=OUTR;lo=0}{const mx=14*dt,k=r>lim?Math.max(lim/r,1-mx/r):r<lo?Math.min(lo/r,1+mx/r):1;D.x*=k;D.z*=k}
  if(PARK.visible)for(const h of HIT){const dx=D.x-h.x,dz=D.z-h.z,q=Math.hypot(dx,dz),k=h.r+.55;if(q<k){D.x=h.x+dx/q*k;D.z=h.z+dz/q*k}}
  const bump=Math.hypot(D.x-ox,D.z-oz);if(bump>1e-4&&!D.air)D.v=Math.max(0,D.v-bump/Math.max(dt,.001)*.35);   // 막히면 속도도 줄이기
  // 점프
  if(D.crouch>0){D.crouch-=dt;if(D.crouch<=0){D.crouch=0;D.air=true;D.vy=D.hop?12.6:9.2;onStep(null,'jump')}}
  if(D.air){D.vy-=24*dt;D.y+=D.vy*dt;D.tuck+=((D.y>.25&&D.vy>-6?1:.15)-D.tuck)*damp(12,dt);if(D.y<=0&&D.vy<0){D.y=0;D.air=false;D.land=1;D.leap=0;if(D.hop){D.out=D.hop.out;D.hop=null;if(!guest&&ball.held){ball.out=D.out;ball.home.set(D.x+Math.sin(D.yaw)*4,0,D.z+Math.cos(D.yaw)*4)}}D.vy=0;D.tuck=0;for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}onStep(null,'land')}}
}
const jump=()=>{if(!D.air&&D.crouch<=0&&!D.busy&&!D.climb){D.wantSit=false;D.crouch=.10;return true}},bark=()=>{if(D.bark>.75){D.bark=0;D.barks=0;return true}},sitDown=()=>{if(!D.air&&!D.busy&&(!D.climb||D.climb.ph==='perch'))D.wantSit=!D.wantSit};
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
    if(D.stage<mk.length&&D.bt>mk[D.stage])onPotty(D.busy,++D.stage);
    if(D.bt>n){const k=D.busy;D.busy=null;D.happy=3;if(k==='poo')D.kick=1.15;onPotty(k,'end')}}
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
  const p=B.pelvis,P0=p.userData.p0;p.position.copy(P0);const tr=D.poo*Math.sin(t*47)*.006*(D.bt>.6?1:0);p.position.y+=y*(1-HK)+.07*D.bow+.10*SD-.78*S-.47*D.poo-.05*D.pee+tr;p.position.z+=.02*S+.05*D.poo;p.position.x-=D.ps*.09*D.pee;
  const acc=cl(-D.acc*.010,-.09,.13)*(1-w2*.5);
  D.lean+=(cl(-D.yr*v*.018,-.24,.24)-D.lean)*damp(8,dt);
  const px=-1.47*HK+.42*D.bow+pit*(1-SD)-fl*.55*(1-SD)-1.16*SD+D.lunge*.5-.66*S-.44*D.poo+jp+acc,wx=fl*.65+.10*S+.34*D.poo+(D.air?-.10+.22*D.tuck:0),cx=fl*.45+.02*S+.10*D.poo;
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
  const tw=D.wag*.62*(1-.85*Math.max(D.poo,D.pee));B.tail1.rotation.set(D.tailUp+.35*S+.55*D.poo+.15*D.pee-.30*w2+.05*Math.sin(t*1.7)-y*.8,0,tw*Math.sin(D.wagP)+.5*sh*Math.sin(D.shake*30-3));B.tail2.rotation.set(-.2*w2,0,tw*.8*Math.sin(D.wagP-.7));B.tail3.rotation.set(-.15*w2,0,tw*.8*Math.sin(D.wagP-1.4));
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
  DOG.position.set(D.x,D.y+D.gy-.018,D.z);DOG.rotation.y=D.yaw;DOG.updateMatrixWorld(true);
  weaponPose(dt);for(const L of LEGS)legIK(L);DOG.updateMatrixWorld(true);if(D.armed&&D.stand<.5)weaponPose(0);
  furU.uTime.value=t;furLag(dt);
}
/* ========== 9. 소리: 전부 코드로 생성 ========== */
const store={get(k,d){try{const v=localStorage.getItem('bao.'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('bao.'+k,JSON.stringify(v))}catch(e){}}};
let AC=null,OUT,NOISE,muted=store.get('mute',false);
function audio(){
  if(AC){if(AC.state==='suspended')AC.resume();return}
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC=new A();OUT=AC.createGain();OUT.gain.value=muted?0:.9;const c=AC.createDynamicsCompressor();OUT.connect(c);c.connect(AC.destination);
  NOISE=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NOISE.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
}
const env=(g,t,a,p,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(p,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
function hiss(t,type,f,q,vol,a,d,f2){const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();s.buffer=NOISE;s.loop=true;b.type=type;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+a+d);b.Q.value=q;env(g,t,a,vol,d);s.connect(b);b.connect(g);g.connect(OUT);s.start(t,Math.random()*.8);s.stop(t+a+d+.05)}
function tone(t,type,f,vol,a,d,f2){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+a+d);env(g,t,a,vol,d);o.connect(g);g.connect(OUT);o.start(t);o.stop(t+a+d+.05)}
const SFX={
  claw(){hiss(AC.currentTime,'bandpass',2100,1.6,.13,.004,.06,1300)},
  bark(n,p=1,vol=1){const t=AC.currentTime+.01,k=(n?1.07:1)*p,o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain(),sh=AC.createWaveShaper(),cu=new Float32Array(257);for(let i=0;i<257;i++)cu[i]=Math.tanh((i/128-1)*3);sh.curve=cu;
    for(const[q,m]of[[o,1],[o2,1.505]]){q.type='sawtooth';q.frequency.setValueAtTime(430*k*m,t);q.frequency.exponentialRampToValueAtTime(860*k*m,t+.045);q.frequency.exponentialRampToValueAtTime(390*k*m,t+.17);q.connect(sh);q.start(t);q.stop(t+.22)}
    for(const[f,q,v]of[[950,3,1],[2100,4,.55],[3300,5,.22]]){const b=AC.createBiquadFilter(),w=AC.createGain();b.type='bandpass';b.frequency.setValueAtTime(f*.75,t);b.frequency.exponentialRampToValueAtTime(f*1.15,t+.05);b.frequency.exponentialRampToValueAtTime(f*.7,t+.17);b.Q.value=q;w.gain.value=v;sh.connect(b);b.connect(w);w.connect(g)}
    env(g,t,.012,.85*vol,.17);g.connect(OUT);hiss(t,'bandpass',1500,1.2,.22,.006,.10)},
  step(v,fr){const t=AC.currentTime;hiss(t,'lowpass',fr?430:340,.8,.05+.022*v,.004,.05);hiss(t,'bandpass',3600+Math.random()*900,.7,.010+.006*v,.008,.07)},
  jump(){hiss(AC.currentTime,'bandpass',500,1,.12,.03,.18,1500)},land(){hiss(AC.currentTime,'lowpass',260,.8,.42,.004,.12)},
  bone(g){const t=AC.currentTime;(g?[784,988,1319,1568]:[880,1319]).forEach((f,i)=>tone(t+i*.065,'triangle',f,.24,.006,.22))},
  throw(){hiss(AC.currentTime,'bandpass',700,1.4,.18,.04,.22,2200)},bounce(v){tone(AC.currentTime,'sine',260,.05*Math.min(4,v),.004,.09,130)},grab(){hiss(AC.currentTime,'bandpass',900,2,.2,.004,.06)},
  pet(){const t=AC.currentTime;tone(t,'sine',520+Math.random()*120,.055,.05,.26,380)},tick(){tone(AC.currentTime,'square',1050,.05,.003,.05)},
  end(){const t=AC.currentTime;[523,659,784,1047].forEach((f,i)=>tone(t+i*.12,'triangle',f,.22,.01,.32))},
  pee(){const t=AC.currentTime,s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain(),l=AC.createOscillator(),lg=AC.createGain();s.buffer=NOISE;s.loop=true;b.type='bandpass';b.frequency.value=2300;b.Q.value=1.1;l.frequency.value=13;lg.gain.value=.025;l.connect(lg);lg.connect(g.gain);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.075,t+.25);g.gain.setValueAtTime(.075,t+1.6);g.gain.linearRampToValueAtTime(.0001,t+2.2);s.connect(b);b.connect(g);g.connect(OUT);s.start(t);l.start(t);s.stop(t+2.25);l.stop(t+2.25);SFX.p=()=>{const n=AC.currentTime;g.gain.cancelScheduledValues(n);g.gain.setTargetAtTime(0,n,.03);lg.gain.value=0;s.stop(n+.15);l.stop(n+.15)}},
  plop(n){const t=AC.currentTime;tone(t,'sine',330-n*30,.2,.008,.12,120);hiss(t+.03,'lowpass',500,.8,.12,.004,.07)},clean(){const t=AC.currentTime;hiss(t,'highpass',2600,.7,.10,.05,.22);[1047,1319,1568].forEach((f,i)=>tone(t+.12+i*.06,'triangle',f,.17,.006,.2))},
  bird(){const t=AC.currentTime,f=2500+Math.random()*1300,n=2+Math.floor(Math.random()*3);for(let i=0;i<n;i++)tone(t+i*.13,'sine',f*(1+Math.random()*.1),.022,.015,.08,f*1.25)}};
const sfx=(n,...a)=>{if(AC&&AC.state==='running'&&!muted&&!document.hidden)try{SFX[n](...a)}catch(e){}};
const hush=()=>{const p=SFX.p;SFX.p=null;if(p)try{p()}catch(e){}};
const setMute=m=>{muted=m;store.set('mute',m);if(AC)OUT.gain.value=m?0:.9;$('mute').setAttribute('aria-pressed',m);$('mute').setAttribute('aria-label',m?'소리 켜기':'소리 끄기')};
onBark=n=>{if(!guest)sfx('bark',n);else friendBark(n)};
onStep=(L,v)=>{if(guest)return;if(v==='bark_'){sfx('claw');const a=D.yaw;for(let i=0;i<2;i++)spawn('grass',D.x+Math.sin(a)*.3+rr(.4),D.gy+1+rr(.8),D.z+Math.cos(a)*.3+rr(.4),-Math.sin(a)*.8+rr(.6),.3,-Math.cos(a)*.8+rr(.6),.5,.16);return}if(v==='grab'){sfx('land');return}if(v==='perch'){sfx('land');say('나무 위에 올라왔어요!');D.happy=4;for(let i=0;i<9;i++)spawn('grass',D.x+rr(1.6),D.gy+2.5+rr(1),D.z+rr(1.6),rr(.6),-.4,rr(.6),1.5,.22);return}if(v==='jump')sfx('jump');else if(v==='land'){sfx('land');puff(D.x,D.z,6,.9)}else{sfx('step',v,L.fr);if(v>4.6&&!L.fr)puff(L.p.x,L.p.z,1,.6)}};

/* ========== 10. 하트·먼지 ========== */
const FX=[],fxT={heart:canvasTex(64,64,x=>{x.fillStyle='#f2647c';x.beginPath();x.moveTo(32,56);x.bezierCurveTo(-8,28,8,2,32,18);x.bezierCurveTo(56,2,72,28,32,56);x.fill()}),dust:canvasTex(64,64,x=>{const g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(236,224,190,.8)');g.addColorStop(1,'rgba(236,224,190,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}),drop:canvasTex(32,32,x=>{x.fillStyle='#ffe566';x.beginPath();x.arc(16,16,13,0,7);x.fill()}),grass:canvasTex(32,32,x=>{x.fillStyle='#6fa03a';x.beginPath();x.moveTo(4,28);x.quadraticCurveTo(10,6,28,3);x.quadraticCurveTo(18,16,8,30);x.fill()}),star:canvasTex(64,64,x=>{x.translate(32,32);x.fillStyle='#ffd34d';x.beginPath();for(let i=0;i<8;i++){const r=i%2?8:29;x.lineTo(Math.cos(i*.785)*r,Math.sin(i*.785)*r)}x.fill()})};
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
  while(d>3&&Math.hypot(D.x+va.x*d,D.z+va.z*d)>(D.out?OUTR-1:FIELD-3))d-=.5;ball.out=D.out;
  if(d<=3){va.set(-D.x,0,-D.z).normalize();d=11}
  ball.home.set(D.x,0,D.z);ball.m.position.set(D.x-va.x*1.6,3.2+D.gy,D.z-va.z*1.6);const T=.95;ball.v.set(va.x*(d*.80)/T,20*T/2-2.6/T,va.z*(d*.80)/T);ball.state='fly';ball.held=false;ball.t=0;ball.m.visible=true;D.wantSit=false;sfx('throw');
}
function ballStep(dt){
  const p=ball.m.position;ball.t+=dt;
  if(ball.held){va.set(0,HC[1]+MY-.045,HC[2]+.46).sub(vb.set(...BONES.head.a));B.head.localToWorld(va);p.copy(va);return}
  if(ball.state==='fly'||ball.state==='rest'){
    ball.v.y-=20*dt;p.addScaledVector(ball.v,dt);
    if(p.y<.15){p.y=.15;if(ball.v.y<-1.2)sfx('bounce',-ball.v.y*.4);ball.v.y=ball.v.y<-1.2?-ball.v.y*.52:0;ball.v.x*=1-(ball.v.y?.18:1.6*dt);ball.v.z*=1-(ball.v.y?.18:1.6*dt)}
    const r=Math.hypot(p.x,p.z)||1,l=ball.out?OUTR-1:FIELD-.6,lo=FENCE+.7;if(ball.out&&r<lo){const nx=p.x/r,nz=p.z/r,q=ball.v.x*nx+ball.v.z*nz;if(q<0){ball.v.x-=1.5*q*nx;ball.v.z-=1.5*q*nz}p.x=nx*lo;p.z=nz*lo}if(r>l){const nx=p.x/r,nz=p.z/r,q=ball.v.x*nx+ball.v.z*nz;if(q>0){ball.v.x-=1.5*q*nx;ball.v.z-=1.5*q*nz}p.x=nx*l;p.z=nz*l}
    for(const h of HIT){const dx=p.x-h.x,dz=p.z-h.z,q=Math.hypot(dx,dz);if(q<h.r+.2){const nx=dx/q,nz=dz/q,w=ball.v.x*nx+ball.v.z*nz;if(w<0){ball.v.x-=1.6*w*nx;ball.v.z-=1.6*w*nz}p.x=h.x+nx*(h.r+.2);p.z=h.z+nz*(h.r+.2)}}
    ball.m.rotation.x+=ball.v.z*dt*4;ball.m.rotation.z-=ball.v.x*dt*4;
  }
}
function fetchAI(){                                         // 공 쫓기 -> 물기 -> 돌아오기 -> 내려놓기
  if(ball.state==='none'||ball.state==='rest'||D.hop)return null;if(!ball.held&&!!ball.out!==!!D.out){ball.state='rest';return null}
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
const ACT={jump(){if(!walkJump())jump()},sit(){sitDown()},bark(){bark()},ball(){throwBall()},shake(){if(D.shake>1.7)D.shake=0},pee(){if(D.climb)say('내려가서 해요');else potty('pee')},poo(){if(D.climb)say('내려가서 해요');else potty('poo')}};
for(const b of document.querySelectorAll('[data-a]'))b.addEventListener('pointerdown',e=>{e.preventDefault();audio();ACT[b.dataset.a]();b.classList.add('on');setTimeout(()=>b.classList.remove('on'),130)});
for(const b of document.querySelectorAll('[data-a]'))b.addEventListener('click',e=>{if(e.detail===0)ACT[b.dataset.a]()});
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey)return;const k=e.code;KEY[k]=1;audio();if(state!=='play')return;if(k==='Escape'){if(!$('bagP').hidden)closeBag();else pause(!paused);return}if(paused)return;if(rpgOn){rpgKey(k,e);return}if(k==='Space'){e.preventDefault();ACT.jump()}if(k==='KeyC')ACT.sit();if(k==='KeyF')ACT.bark();if(k==='KeyE')ACT.ball();if(k==='KeyR')ACT.shake();if(k==='KeyQ')ACT.pee();if(k==='KeyZ')ACT.poo();});
addEventListener('keyup',e=>{KEY[e.code]=0});addEventListener('blur',()=>{for(const k in KEY)KEY[k]=0});
const pts=new Map(),ray=new THREE.Raycaster(),sph=new THREE.Sphere(),nd=new THREE.Vector2();let pin=0,petStroke=0;
const PETB=[['head',.62,0,.16,.10],['chest',.52,0,0,.25],['waist',.46,0,0,.1],['pelvis',.52,0,-.02,-.1],['tail2',.30,0,.1,0]];
function touchDog(e){nd.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(nd,CAM);let best=null,bd=1e9;for(const[n,r,x,y,z]of PETB){sph.center.copy(B[n].localToWorld(va.set(x,y,z)));sph.radius=r;const h=ray.ray.intersectSphere(sph,vb);if(h){const d=h.distanceTo(CAM.position);if(d<bd){bd=d;best=h.clone()}}}return best}
cv.addEventListener('pointerdown',e=>{audio();cv.setPointerCapture(e.pointerId);const h=pts.size===0&&!rpgOn&&touchDog(e);if(!h&&pts.size===0)cleanPoo();pts.set(e.pointerId,{x:e.clientX,y:e.clientY,pet:!!h});if(h){petAt(h,.35);petStroke=0}pin=0});
cv.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;o.x=e.clientX;o.y=e.clientY;
  if(o.pet){const h=touchDog(e);if(h){petStroke+=Math.hypot(dx,dy);petAt(h,.9)}return}
  if(pts.size===1){cam.yaw-=dx*.0075;cam.pit=cl(cam.pit+dy*.005,-.06,1.05);cam.free=2.2}
  else{const[p,q]=[...pts.values()],d=Math.hypot(p.x-q.x,p.y-q.y);if(pin)cam.zoom=cl(cam.zoom*pin/d,.45,1.6);pin=d}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{pts.delete(e.pointerId);pin=0});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.zoom=cl(cam.zoom*(1+e.deltaY*.001),.45,1.6)},{passive:false});
let heartAt=0,touchW=0;const petAt=(h,s)=>{D.petV=Math.max(D.petV,s);furU.uTouch.value.set(h.x,h.y,h.z,0);touchW=1;if(petStroke>60&&T0>heartAt){heartAt=T0+.55;heart();sfx('pet')}};
document.addEventListener('contextmenu',e=>e.preventDefault());

/* ========== 13. 게임 진행 ========== */
let sayT=-9,state='title',mode='free',score=0,left=60,count=0,best=store.get('best',0),T0=0,paused=false,lastSec=0;
const show=(id,v)=>{$(id).hidden=!v},say=(s,big)=>{sayT=T0;const e=$('pop');e.textContent=s;e.className='';void e.offsetWidth;e.className=big?'big go':s.length>9?'long go':'go'};
function hud(){$('score').textContent=score;$('time').textContent=Math.max(0,Math.ceil(left));$('pill').classList.toggle('hurry',mode==='time'&&left<10&&state==='play')}
function start(m){
  audio();mode=m;state='play';paused=false;score=0;left=60;Object.assign(D,ZERO(),{wantSit:false,petV:0,happy:0});for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}
  pottyReset();ball.state='none';ball.held=false;ball.m.visible=false;cam.mode='follow';cam.free=0;cam.yaw=D.yaw+Math.PI;cam.pit=.26;cam.zoom=1;
  BONE.forEach((b,i)=>{b.on=b.g.visible=false;if(m==='time')placeBone(b,i<7)});count=m==='time'?3.2:0;lastSec=4;
  for(const i of['title','over','menu'])show(i,false);for(const i of['play','pill'])show(i,true);show('pill',m==='time');hud();if(m==='free'){friendsReset();const n=store.get('tip',0);say(n%2?'친구들이 기다리고 있어요':'나무나 울타리 앞에서 점프!');store.set('tip',n+1)}
}
function finish(){hush();D.busy=null;peeOn=false;D.watch=cp;ball.state='none';ball.held=false;ball.m.visible=false;joyOff();state='over';sfx('end');const rec=score>best;if(rec){best=score;store.set('best',best)}D.wantSit=true;D.happy=6;cam.mode='face';cam.off=[.45,-.45,.9,-.9,1.4,-1.4].find(o=>clear(D.x,D.z,Math.sin(D.yaw+o),Math.cos(D.yaw+o),8)>=8)??.45;BONE.forEach(b=>{b.on=b.g.visible=false});
  $('overN').textContent=score;$('overB').textContent=rec&&score>0?'최고 기록이에요!':`최고 기록 ${best}개`;show('play',false);show('pill',false);setTimeout(()=>{if(state==='over')show('over',true)},700)}
function home(){hopSay=false;if(rpgOn)rpgLeave();pottyReset();joyOff();state='title';paused=false;cam.mode='title';cam.yaw=.55;cam.pit=.10;cam.zoom=1;camInit=true;Object.assign(D,ZERO(),{watch:null,wantSit:true});for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}ball.state='none';ball.held=false;ball.m.visible=false;BONE.forEach(b=>{b.on=b.g.visible=false});for(const i of['over','menu','play','pill','rpg','bagP'])show(i,false);show('title',true);advText();$('bestT').textContent=best?`뼈다귀 최고 기록 ${best}개`:'';$('bestT').hidden=!best}
function pause(v){if(state!=='play'||(rpgOn&&!$('res').hidden))return;if(v&&!$('bagP').hidden)closeBag();paused=v;joyOff();if(v)hush();show('menu',v)}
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
  if(!rpgOn)D.watch=D.busy&&D.bt>.5?cp:ball.state==='fly'?ball.m.position:near&&D.v<4?near.g.position:null;
}
function input(){
  let x=JOY.x,y=JOY.y,m=Math.hypot(x,y);const kx=(KEY.KeyD||KEY.ArrowRight?1:0)-(KEY.KeyA||KEY.ArrowLeft?1:0),ky=(KEY.KeyS||KEY.ArrowDown?1:0)-(KEY.KeyW||KEY.ArrowUp?1:0);
  if(kx||ky){const l=Math.hypot(kx,ky);x=kx/l;y=ky/l;m=KEY.ShiftLeft||KEY.ShiftRight?.6:1}
  if(state!=='play'||count>0)return{x:0,z:0,m:0};
  if(D.busy){if(m>.35)pottyStop();else return{x:0,z:0,m:0}}
  if(rpgOn){const a=cam.yaw+Math.PI,s=Math.sin(a),c=Math.cos(a);return rpgInput({x:-y*s-x*c,z:-y*c+x*s,m:m<.1?0:Math.min(1,m),user:true})}
  if(m<.10){const a=fetchAI();return a||{x:0,z:0,m:0}}
  const a=cam.yaw+Math.PI,s=Math.sin(a),c=Math.cos(a);return{x:-y*s-x*c,z:-y*c+x*s,m:Math.min(1,m),user:true};
}

/* ========== 14. 카메라: 뒤에서 부드럽게 ========== */
const cp=V(0,2,9),ct=V(0,1.3,0);let camInit=true;
// 나무 기둥이 바오를 가리면 카메라를 그 앞까지만 뒤로
const clear=(x,z,sx,sz,d)=>{let m=d;for(const h of HIT){if(h.b)continue;const dx=h.x-x,dz=h.z-z,t=dx*sx+dz*sz;if(t<=0)continue;const q=Math.abs(dx*sz-dz*sx),w=1.75;if(q<w){const e=t-Math.sqrt(w*w-q*q);if(e<m)m=e}}return m};
function camStep(dt,inp){
  cam.free=Math.max(0,cam.free-dt);const tall=CAM.aspect<.8;let d,ty,yaw,pit,fx=0;
  if(cam.mode==='title'){cam.yaw+=dt*.10*(pts.size?0:1);d=(tall?9.2:7.6);ty=tall?.95:1.3;yaw=cam.yaw;pit=Math.max(.02,cam.pit)}
  else if(cam.mode==='face'){cam.yaw+=angd(D.yaw+cam.off-cam.yaw)*damp(3.4,dt);d=tall?7.4:6.4;ty=tall?.9:1.2;yaw=cam.yaw;pit=.10}
  else if(cam.mode==='rpg'){d=tall?20:14;ty=tall?.4:.9;yaw=cam.yaw;pit=cam.pit;fx=0;pit=cl(pit,.35,1.2)}
  else{const f=ball.state==='fly'||ball.state==='back';if(cam.free<=0&&D.v>.6&&!f){const a=angd(D.yaw+Math.PI-cam.yaw);cam.yaw+=a*damp(Math.abs(a)>2.5?.35:1.25,dt)*cl(D.v/3)}
    if(cam.free>0||D.petV>0)cam.hush=1;if(cam.side==null)cam.hush=0;if(cam.side!=null&&!cam.hush&&!pts.size&&!D.climb&&D.v<1.2){cam.yaw+=angd(cam.side-cam.yaw)*damp(1.7,dt)}
    if(cam.free<=0&&D.v>.6)cam.pit+=(.26-cam.pit)*damp(1,dt);d=(tall?11.2:9.4)+D.v*.18;ty=tall?1.25:1.5;yaw=cam.yaw;pit=cam.pit;fx=.35*Math.min(1,D.v/6);if(cam.side!=null&&!cam.hush&&!D.climb){fx=1.35;d+=.8}if(D.climb){const c=D.climb,up=c.ph==='perch'||c.ph==='mount';if(cam.free>0&&up)c.look=1;if(cam.free<=0&&!c.look){cam.yaw+=angd((up?c.T.branch+.75:c.phi+.5)-cam.yaw)*damp(up?1.6:3,dt);cam.pit+=((up?.13:.10)-cam.pit)*damp(2,dt)}d+=up?2.6:1.6;ty=1.7}}
  d*=cam.zoom;const k=cam.mode==='follow'?9:4,px=D.x+Math.sin(D.yaw)*(.05+fx),pz=D.z+Math.cos(D.yaw)*(.05+fx);
  va.set(px,ty+(D.climb||D.leap?D.y+D.gy:D.y*.35),pz);if(camInit)ct.copy(va);ct.lerp(va,damp(k,dt));
  // 카메라가 울타리 밖으로 나가면 위에서 내려다보기
  const cr=Math.hypot(ct.x+Math.sin(yaw)*d*.96,ct.z+Math.cos(yaw)*d*.96),out=D.climb||D.leap?0:D.out?cl((FENCE+2-cr)/4)*cl((FENCE+9-Math.hypot(D.x,D.z))/4):cl((cr-FIELD+1)/4)*(D.hop?.4:1);cam.up+=((cam.mode==='follow'?out:0)-cam.up)*(camInit?1:damp(4,dt));pit=Math.max(pit,pit+(.86-pit)*cam.up);
  const c=Math.cos(pit),raw=cam.mode==='rpg'||(D.climb&&D.climb.ph==='perch')?99:clear(ct.x,ct.z,Math.sin(yaw),Math.cos(yaw),c*d)/c,dm=Math.max(4.2,raw);
  if(raw<d*.62&&cam.free<=0){const l=clear(ct.x,ct.z,Math.sin(yaw+.35),Math.cos(yaw+.35),c*d),r=clear(ct.x,ct.z,Math.sin(yaw-.35),Math.cos(yaw-.35),c*d);cam.yaw+=(l>=r?1:-1)*dt*1.5}  // 가리면 옆으로 비켜 서기
  cam.dist+=(Math.min(d,dm)-cam.dist)*(camInit?1:damp(dm<cam.dist?16:3,dt));d=cam.dist;vb.set(ct.x+Math.sin(yaw)*c*d,Math.max(.35,ct.y+Math.sin(pit)*d),ct.z+Math.cos(yaw)*c*d);
  if(camInit)cp.copy(vb);cp.lerp(vb,damp(cam.mode==='follow'||cam.mode==='rpg'?14:5,dt));camInit=false;CAM.position.copy(cp);CAM.lookAt(ct);if(cam.shake>0){cam.shake=Math.max(0,cam.shake-dt*1.6);const q=cam.shake*cam.shake*.9;CAM.position.x+=rr(q);CAM.position.y+=rr(q);CAM.position.z+=rr(q)}
}
function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio(DPR);R.setSize(w,h,false);CAM.aspect=w/h;CAM.fov=w<h?40:32;CAM.updateProjectionMatrix()}
addEventListener('resize',size);

/* ========== 15. 반복 + 느려지면 털 겹 수부터 줄이기 ========== */
let last=0,acc=0,cnt=0,good=0,cap=0,warm=1.2,lv=0,birdAt=4;
const STEPS=[[30,2,1],[24,2,1],[24,1.5,.8],[18,1.5,.6],[18,1.15,.5],[12,1.1,.35],[10,.85,.2]];  // 털 겹, 선명도, 풀 양
function level(i){lv=i;const[n,d,g]=STEPS[i];setLayers(n);grass.geometry.instanceCount=Math.floor(8500*g);const p=Math.min(devicePixelRatio||1,d);if(p!==DPR){DPR=p;size()}}
function tune(fps){
  $('stat').textContent=`초당 ${Math.round(fps)}장, 털 ${layers}겹`;if(window.NOTUNE)return;
  if(fps<46&&lv<STEPS.length-1){cap=lv+1;good=0;level(Math.min(STEPS.length-1,lv+(fps<24?2:1)))}
  else if(fps>57&&lv>cap&&++good>4){good=0;level(lv-1)}
}
function step(dt){
  if(paused)return;if(rpgOn)dt=rpgTime(dt);T0+=dt;const inp=input();
  if(state==='play'&&count<=0||D.v>.01||D.air||D.crouch>0)drive(inp,dt);
  touchW*=1-damp(5,dt);furU.uTouch.value.w=touchW;
  animate(T0,dt);ballStep(dt);gameStep(dt);rpgStep(dt);walkStep(dt);fxStep(dt);pottyFx(dt);camStep(dt,inp);
  DL.target.position.set(D.x,.9+(D.gy+(D.leap?D.y:0))*.8,D.z);DL.position.copy(DL.target.position).addScaledVector(SUN,11);
  GR.uT.value=T0;GR.uC.value.set(ct.x*.75+cp.x*.25,ct.z*.75+cp.z*.25);GR.uDog.value.set(D.x,D.y+D.gy,D.z);SEE.value.set(D.x,D.y+D.gy+1.6,D.z,rpgOn?3.6:2.4);SEET.value.set(D.x,1.3+D.gy,D.z,rpgOn||(D.climb&&D.climb.look)?1.9:0);SKY.position.set(cp.x,0,cp.z);
  if(T0>birdAt){birdAt=T0+3+Math.random()*7;sfx('bird')}
}
function frame(now){
  requestAnimationFrame(frame);const ms=last?Math.min(now-last,250):16;last=now;
  step(Math.min(ms/1000,.05));R.render(SC,CAM);
  if((warm-=ms/1000)>0||paused)return;acc+=ms;cnt++;if(acc>900){tune(1000*cnt/acc);acc=cnt=0}
}
setTimeout(()=>{try{build();gearInit();rpgInit();level(0);friendsInit();size();setMute(muted);home();cam.yaw=.55;D.sit=1;for(const L of LEGS)neutral(L,L.p);for(let i=0;i<40;i++)step(.016);for(const f of FX){f.s.material.map=fxT.dust}R.compile(SC,CAM);R.render(SC,CAM);$('load').classList.add('off');
  window.BAO={FR,TREE,climbStart,climbOff,walkJump,get WALK(){return walkCtx()},RPG,setWeapon,setCloth,setHat,setNeck,D,POOS,POOL,potty,LEGS,cam,JOY,ball,BONE,step,start,home,finish,ACT,KEY,throwBall,level,petAt,render:()=>R.render(SC,CAM),get B(){return B},V,CAM,snapCam(){camInit=true;step(.001)},info:()=>({state,score,left,lv,tris:R.info.render.triangles,calls:R.info.render.calls,err:R.getContext().getError()}),set(o){if('left'in o)left=o.left;if('count'in o)count=o.count}};
  if(!window.MANUAL)requestAnimationFrame(frame)}catch(e){$('load').textContent='바오를 불러오지 못했어요. 새로고침해 주세요.';throw e}},30);
/* ========== 16. 장비 모양: 무기, 옷, 모자, 목걸이 ========== */
const gm=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.5,...o});
const cyl=(r1,r2,h,y,c,seg=12)=>{const g=new THREE.CylinderGeometry(r1,r2,h,seg);g.translate(0,y,0);return[g,c]};
const sphG=(r,x,y,z,c,sx=1,sy=1,sz=1)=>{const g=new THREE.SphereGeometry(r,14,10);g.scale(sx,sy,sz);g.translate(x,y,z);return[g,c]};
const boxG=(a,b,c,x,y,z,col,rz=0)=>{const g=new THREE.BoxGeometry(a,b,c);g.rotateZ(rz);g.translate(x,y,z);return[g,col]};
const bladeG=(L,w,c,edge)=>{const s=new THREE.Shape();s.moveTo(-w,0);s.lineTo(-w*.92,L*.82);s.lineTo(0,L);s.lineTo(w*.92,L*.82);s.lineTo(w,0);const g=new THREE.ExtrudeGeometry(s,{depth:.03,bevelEnabled:true,bevelThickness:.022,bevelSize:.02,bevelSegments:1,steps:1});g.translate(0,.16,-.015);return[g,c]};
const grip=c=>[cyl(.045,.045,.42,-.10,c||'#6b4427'),sphG(.065,0,-.33,0,'#d8b04a')];
const WSHAPE={                                              // [도형 목록, 날 길이]
  stick:c=>[[cyl(.045,.062,1.5,.48,c||'#8a5f3a',8),boxG(.05,.34,.05,.13,.72,0,'#8a5f3a',-.75),sphG(.10,.25,.86,0,'#7fb24d',1,.5,.5)],1.2],
  bone:c=>[[...grip(),cyl(.075,.075,1.0,.66,c||'#fff4dd'),sphG(.13,-.10,1.20,0,c||'#fff4dd'),sphG(.13,.10,1.20,0,c||'#fff4dd'),sphG(.10,-.09,.14,0,c||'#fff4dd'),sphG(.10,.09,.14,0,c||'#fff4dd')],1.35],
  sword:c=>[[...grip(),boxG(.40,.07,.09,0,.13,0,'#d8b04a'),bladeG(1.25,.085,c||'#dfe7ee')],1.45],
  great:c=>[[...grip('#4a3324'),boxG(.56,.10,.12,0,.14,0,'#d8b04a'),bladeG(1.55,.15,c||'#cfd8e2'),sphG(.075,0,.15,.05,'#e24b5a')],1.8],
  hammer:c=>[[cyl(.045,.045,1.35,.38,'#6b4427'),boxG(.62,.36,.36,0,1.12,0,c||'#8d98a5'),boxG(.10,.40,.40,-.27,1.12,0,'#d8b04a'),boxG(.10,.40,.40,.27,1.12,0,'#d8b04a')],1.4],
  carrot:c=>{const g=new THREE.ConeGeometry(.17,1.25,14);g.translate(0,.82,0);const L=[[g,c||'#f08a2c'],cyl(.05,.05,.40,-.05,'#5f9a3a')];for(let i=0;i<4;i++)L.push(boxG(.05,.34,.03,(i-1.5)*.07,-.32,0,'#6fb044',(i-1.5)*-.3));return[L,1.35]},
};
let wLen=1.4;const strip=g=>{while(g.children.length){const o=g.children[0];g.remove(o);o.geometry.dispose();o.material.dispose()}};
function setWeapon(it){
  strip(WPN);D.armed=!!it;WPN.visible=!!it;if(!it)return;
  const[L,len]=WSHAPE[it.m](it.c);wLen=len;const e=it.el,m=new THREE.Mesh(merge(L.map(([g,c])=>{if(!g.attributes.uv){const n=g.attributes.position.count;g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(n*2),2))}return[g,c]})),new THREE.MeshStandardMaterial({vertexColors:true,roughness:it.m==='stick'||it.m==='carrot'?.8:.32,metalness:.15,emissive:e==='fire'?'#ff4a10':e==='ice'?'#2a9cff':e==='bolt'?'#ffd21a':'#000',emissiveIntensity:e?.38:0}));
  m.castShadow=true;WPN.add(m);
}
// 옷: [무늬, 색1, 색2, 단 색, 금속]
const CSTYLE={knit:[0,'#a98a92','#a98a92','#8f717a',0],green:[1,'#6e9c84','#7fae95','#557f69',0],santa:[2,'#c02430','#ffffff','#ffffff',0],armor:[3,'#aeb9c6','#e0b850','#7d8896',1],flower:[4,'#2f4858','#ff8fa0','#f2efe6',0],ninja:[1,'#26262e','#33333d','#c03040',0],royal:[5,'#5a2f9a','#f0c348','#f0c348',.4],gold:[3,'#f0c040','#ffffff','#b8860b',1]};
function setCloth(it){
  CLOTH.visible=!!it;furU.uCloth.value=it?1:0;if(!it)return;const[p,a,b,c,m]=CSTYLE[it.m];clothU.uPat.value=p;clothU.uC1.value.set(a);clothU.uC2.value.set(b);clothU.uC3.value.set(c);clothU.uMetal.value=m}
const HAT=new THREE.Group(),NECK=new THREE.Group();
const furry='#fbf8f2';
const HSHAPE={
  santa(){const L=[],n=26;let px=0,py=0;for(let i=0;i<n;i++){const u=i/n,g=new THREE.CylinderGeometry(.34*(1-u)+.02,.34*(1-(i-1)/n)+.02,.045,18);px=-.42*u*u;py=.08+u*.80-.30*u*u*u;g.rotateZ(u*1.0);g.translate(px,py,0);L.push([g,'#c9202e'])}for(let i=0;i<20;i++){const a=i/20*6.283;L.push(sphG(.085,Math.cos(a)*.345,.03+.02*Math.sin(i*2.7),Math.sin(a)*.345,furry))}L.push(sphG(.13,px-.05,py+.02,0,furry));return L},
  crown(){const L=[cyl(.31,.29,.17,.10,'#f2c23c',24)];for(let i=0;i<7;i++){const a=i/7*6.283,g=new THREE.ConeGeometry(.075,.22,6);g.translate(Math.cos(a)*.30,.28,Math.sin(a)*.30);L.push([g,'#f2c23c'],sphG(.038,Math.cos(a)*.30,.40,Math.sin(a)*.30,i%2?'#e2445c':'#3f9be8'))}return L},
  helm(){const g=new THREE.SphereGeometry(.535,28,14,0,6.283,0,1.36);g.scale(1,1,1.03);g.translate(0,-.25,0);const L=[[g,'#aeb9c6'],boxG(.07,.10,.62,0,.27,0,'#d8b04a'),(()=>{const r=new THREE.TorusGeometry(.525,.032,8,40);r.rotateX(Math.PI/2);r.scale(1,1,1.03);r.translate(0,-.14,0);return[r,'#d8b04a']})()];for(let i=0;i<9;i++)L.push(sphG(.10,0,.31+.13*Math.sin(i/8*3.1),.26-i*.085,'#d63848',.6,1,1));return L},
  straw(){return[cyl(.30,.34,.24,.13,'#e6c477',24),cyl(.62,.62,.035,.02,'#e6c477',28),cyl(.35,.35,.07,.05,'#c9483a',24)]},
  party(){const g=new THREE.ConeGeometry(.25,.62,20);g.translate(0,.32,0);const L=[[g,'#ff7eb0'],sphG(.09,0,.66,0,'#ffe066')];for(let i=0;i<9;i++){const u=.12+(i*.37%.7),a=i*2.4;L.push(sphG(.035,Math.cos(a)*.25*(1-u),.02+.62*u,Math.sin(a)*.25*(1-u),i%2?'#6ee0ff':'#fff'))}return L},
  wizard(){const L=[cyl(.60,.60,.03,.02,'#4a3aa8',28)];const g=new THREE.ConeGeometry(.33,.85,22);g.translate(0,.43,0);g.rotateZ(.12);L.push([g,'#5a47c4'],cyl(.345,.35,.08,.06,'#f2c23c',24));for(let i=0;i<7;i++){const u=.2+(i*.31%.6),a=i*2.1;L.push(sphG(.035,Math.cos(a)*.33*(1-u)-.05*u,.85*u+.02,Math.sin(a)*.33*(1-u),'#ffe68a'))}return L},
};
function setHat(it){strip(HAT);if(!it)return;const met=it.m==='helm'||it.m==='crown',o=new THREE.Mesh(merge(HSHAPE[it.m]()),new THREE.MeshStandardMaterial({vertexColors:true,roughness:met?.3:.85,metalness:met?.35:0,side:it.m==='helm'?THREE.DoubleSide:THREE.FrontSide,emissive:met?'#3a3426':'#1c1a18'}));o.castShadow=true;HAT.add(o)}
const NCOL={bell:['#d63848','#f2c23c'],gem:['#3a4a8a','#4fd0ff'],heart:['#ff9ab8','#ff4f7b'],star:['#4a3aa8','#ffe066'],bone:['#5a3a24','#fff4dd']};
function setNeck(it){strip(NECK);if(it)NECK.add(mkNeck(it))}
function mkNeck(it){const[c,g]=NCOL[it.m],r=new THREE.TorusGeometry(.375,.045,10,40);r.scale(1,1.02,1);const L=[[r,c],sphG(it.m==='bell'?.105:.095,0,-.42,.03,g,1,1,it.m==='bell'?1:.6)];if(it.m==='bell')L.push(sphG(.03,0,-.49,.10,'#4a3010'));const o=new THREE.Mesh(merge(L),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.2,emissive:'#241a10'}));return o}
function gearInit(){
  HAT.position.set(0,HC[1]+.325-BONES.head.a[1],HC[2]-.02-BONES.head.a[2]);HAT.rotation.set(-.10,0,.10);B.head.add(HAT);
  NECK.position.set(0,1.63-BONES.neck.a[1],.71-BONES.neck.a[2]);NECK.rotation.x=-.95;B.neck.add(NECK);
}
/* ========== 17. 바오 모험: 성장, 장비, 저장 ========== */
const RAR=[['일반','#efe7d8'],['매직','#7cbcff'],['레어','#ffd84d'],['유니크','#ff86d6'],['전설','#ff9d42']];
const SLOT={w:'무기',c:'옷',h:'모자',n:'목걸이'};
const KIND={                                                // [이름, 모양, 나오는 레벨]
  w:[['나뭇가지','stick',1],['뼈다귀 방망이','bone',1],['당근 방망이','carrot',2],['강철 검','sword',3],['쿵쿵 망치','hammer',5],['용사의 대검','great',7]],
  c:[['곰돌이 니트','knit',1],['초록 줄무늬 니트','green',1],['꽃무늬 하네스','flower',2],['산타 옷','santa',3],['닌자 옷','ninja',4],['기사 갑옷','armor',6],['왕실 예복','royal',8],['황금 갑옷','gold',10]],
  h:[['고깔모자','party',1],['밀짚모자','straw',1],['산타 모자','santa',3],['마법사 모자','wizard',4],['기사 투구','helm',6],['왕관','crown',9]],
  n:[['방울 목걸이','bell',1],['하트 목걸이','heart',2],['뼈다귀 목걸이','bone',3],['별 목걸이','star',5],['보석 목걸이','gem',7]]};
const EL={fire:['불꽃','#ff6a2a'],ice:['얼음','#58b8ff'],bolt:['번개','#ffd21a']};
const OPT={ap:['공격력','%',4,9],hp:['체력','%',5,11],cr:['치명타','%',2,5],le:['흡혈','%',1,3],hs:['공격 속도','%',4,9],mv:['이동 속도','%',3,7],cd:['재사용 감소','%',3,7]};
const PRE=['','튼튼한','빛나는','영웅의','전설의'];
const rint=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
function makeItem(slot,lv,rar){
  const ks=KIND[slot].filter(k=>k[2]<=lv+1),k=ks[Math.max(0,ks.length-1-Math.floor(Math.random()*Math.min(4,ks.length)))],p=(4+lv*2.3)*[1,1.25,1.6,2.1,2.8][rar]*(.9+Math.random()*.2);
  const it={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),s:slot,m:k[1],r:rar,lv,o:{}};
  if(slot==='w'){it.at=Math.round(p);if(rar>=2||Math.random()<.12)it.el=pick(['fire','ice','bolt'])}
  if(slot==='c'){it.df=Math.round(p*.55);it.hp=Math.round(p*2.4)}
  if(slot==='h'){it.df=Math.round(p*.3);it.hp=Math.round(p*1.5);it.mp=Math.round(p*.8)}
  if(slot==='n'){it.at=Math.round(p*.28);it.mp=Math.round(p*1.1);it.o.cr=2+rar}
  const ps=Object.keys(OPT);for(let i=0;i<rar;i++){const q=pick(ps);it.o[q]=(it.o[q]||0)+rint(OPT[q][2],OPT[q][3])}
  it.n=[PRE[rar],it.el?EL[it.el][0]:'',k[0]].filter(Boolean).join(' ');return it}
const upK=i=>1+.08*(i.up||0),upCost=i=>Math.round((18+i.lv*12)*(1+(i.up||0)*.7)*[1,1.2,1.5,2,2.6][i.r]),nm=i=>i.n+(i.up?` +${i.up}`:'');
const worth=i=>i?upK(i)*((i.at||0)*2.2+(i.df||0)*2+(i.hp||0)*.45+(i.mp||0)*.25)+Object.values(i.o).reduce((a,b)=>a+b,0)*2.4+(i.el?6:0):0,price=i=>Math.round((4+i.lv*2)*[1,1.7,3.5,7,14][i.r]);
const fresh=()=>({v:1,lv:1,ex:0,g:30,pot:3,st:1,top:1,sp:0,sk:[1,0,0,0],eq:{w:{id:'s0',s:'w',m:'stick',r:0,lv:1,at:5,o:{},n:'나뭇가지'},c:null,h:null,n:null},bag:[]});
let S=store.get('rpg',null);{const f=fresh(),okI=i=>i&&typeof i==='object'&&SLOT[i.s]&&KIND[i.s].some(k=>k[1]===i.m)&&RAR[i.r]&&i.lv>0&&i.o&&typeof i.o==='object'&&(!i.el||EL[i.el]);   // 저장이 깨졌으면 멀쩡한 부분만 살림
  if(!S||S.v!==1||typeof S!=='object')S=f;for(const k of['lv','ex','g','pot','st','top','sp'])if(!Number.isFinite(S[k])||S[k]<0)S[k]=f[k];S.lv=Math.max(1,S.lv|0);S.st=Math.max(1,S.st|0);
  if(!Array.isArray(S.sk)||S.sk.length!==4||S.sk.some(v=>!Number.isFinite(v)))S.sk=[1,S.lv>1?1:0,S.lv>2?1:0,S.lv>4?1:0];if(!S.eq||typeof S.eq!=='object')S.eq=f.eq;for(const k in f.eq)if(!okI(S.eq[k])||S.eq[k].s!==k)S.eq[k]=f.eq[k];S.bag=Array.isArray(S.bag)?S.bag.filter(okI):[]}
const save=()=>store.set('rpg',S),need=l=>Math.round(38*Math.pow(l,1.55));
const ST={};
function calc(){
  const o={ap:0,hp:0,cr:0,le:0,hs:0,mv:0,cd:0},l=S.lv-1;let at=10+l*2.6,df=2+l*1.1,hp=110+l*19,mp=50+l*6;
  for(const k in S.eq){const i=S.eq[k];if(!i)continue;const u=upK(i);at+=(i.at||0)*u;df+=(i.df||0)*u;hp+=(i.hp||0)*u;mp+=(i.mp||0)*u;for(const q in i.o)o[q]+=i.o[q]}
  Object.assign(ST,{at:at*(1+o.ap/100),df,hp:Math.round(hp*(1+o.hp/100)),mp:Math.round(mp),cr:Math.min(60,6+o.cr),le:Math.min(12,o.le),hs:1+Math.min(60,o.hs)/100,mv:1+Math.min(40,o.mv)/100,cd:1-Math.min(40,o.cd)/100});
  P.hp=Math.min(P.hp,ST.hp);P.mp=Math.min(P.mp,ST.mp)}
const wear=()=>{setCloth(S.eq.c);setHat(S.eq.h);setNeck(S.eq.n);if(rpgOn)setWeapon(S.eq.w);calc()};

/* ========== 18. 스킬 ========== */
const SK=[
  {n:'회전 베기',un:1,mp:10,cd:5,d:l=>`두 발로 서서 빙글빙글 돌며 주변을 ${Math.round((70+l*14))}%씩 여러 번 베어요`,i:'<path d="M12 4a8 8 0 1 1-7.500 5.200M4 4v5.500h5.500" fill="none"/>'},
  {n:'돌진 물기',un:2,mp:8,cd:4,d:l=>`무기를 물고 돌진해 지나가는 적에게 ${150+l*30}% 피해를 줘요`,i:'<path d="M3 12h14M12 6l6 6-6 6M3 7h5M3 17h5" fill="none"/>'},
  {n:'우렁찬 포효',un:3,mp:15,cd:9,d:l=>`크게 짖어 넓게 ${90+l*25}% 피해를 주고 기절시켜요`,i:'<path d="M4 9v6h4l5 4V5L8 9zM17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14" fill="none"/>'},
  {n:'뼈다귀 비',un:5,mp:30,cd:18,d:l=>`하늘에서 뼈다귀 ${10+l*2}개가 떨어져 각각 ${140+l*25}% 피해를 줘요`,i:'<path d="M7 3v7M12 5v9M17 3v7M5 20h14M9 17l3 3 3-3" fill="none"/>'}];
let rpgOn=false;const LATE=[],later=(t,f)=>LATE.push({t,f});   // 게임 시간 기준 예약(일시정지하면 같이 멈춤)
const P={hp:110,mp:50,cds:[0,0,0,0],pcd:0,inv:0,combo:0,comboT:0,chain:0,chainT:0,hold:false,dead:false,hitS:0,slow:1};
const RPG={P,ST,SK,makeItem,get S(){return S},set S(v){S=v},M:[],start:(s)=>rpgStart(s),cast:i=>cast(i),attack:()=>attack(),spawn:(t,x,z,b)=>spawnMon(t,x,z,b),next:()=>nextStage(),wear,fresh,openBag:t=>openBag(t),theme:t=>setTheme(t),gain:n=>gainExp(n),drop:(...a)=>drop(...a),info:()=>({hp:P.hp,mp:P.mp,stage:run.stage,wave:run.wave,phase:run.phase,mons:RPG.M.length,lv:S.lv,ex:S.ex,g:S.g,bag:S.bag.length,act:D.act&&D.act.k})};

/* ========== 19. 몬스터 만들기 ========== */
const eyeW=(x,y,z,r=.1)=>[sphG(r,x,y,z,'#ffffff',1,1.15,.6),sphG(r*.55,x*.96,y,z+r*.45,'#15101a',1,1.2,.6)];
const MM=(L,o={})=>{const m=new THREE.Mesh(merge(L),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,...o}));m.castShadow=true;return m};
const shadowT=canvasTex(64,64,x=>{const g=x.createRadialGradient(32,32,4,32,32,31);g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
const MON={
  slime:{n:'말랑 슬라임',hp:26,at:7,ex:8,sp:2.4,r:.62,rg:1.25,c:['#6fd36a','#5cc4e8','#a77be0','#ff7a4a'],
    mk(c){const g=new THREE.Group(),L=[sphG(.62,0,.48,0,c,1,.80,1),...eyeW(-.2,.60,.50),...eyeW(.2,.60,.50),sphG(.07,0,.40,.58,'#33202a',1.3,.6,.4),sphG(.13,-.26,.86,.12,'#ffffff',1,.6,1)];const b=MM(L,{roughness:.12,transparent:true,opacity:.93});g.add(b);return{g,b,an(t,m){const h=Math.abs(Math.sin(t*5)),q=m.mv;b.position.y=h*.42*q;b.scale.set(1+.14*(1-h)*q+m.wind*.25,1-.18*(1-h)*q-m.wind*.35+.03*Math.sin(t*3),1+.14*(1-h)*q+m.wind*.25)}}}},
  mush:{n:'버섯돌이',hp:36,at:9,ex:11,sp:2.0,r:.6,rg:1.3,c:['#e2574a','#d97bb0','#7a6ae0','#ff8a2a'],
    mk(c){const g=new THREE.Group(),L=[cyl(.26,.34,.62,.42,'#f6e7cf'),sphG(.66,0,.80,0,c,1,.68,1),...eyeW(-.13,.52,.30,.075),...eyeW(.13,.52,.30,.075)];for(let i=0;i<7;i++){const a=i*2.4,r=.18+(i%3)*.17;L.push(sphG(.10,Math.cos(a)*r,1.20-r*r*.75,Math.sin(a)*r,'#fff6e8',1,.45,1))}const b=MM(L);const f=[-1,1].map(s=>{const q=MM([sphG(.15,s*.17,.10,.06,'#8a5a3a',1,.7,1.3)]);g.add(q);return q});g.add(b);return{g,b,an(t,m){const w=Math.sin(t*9)*m.mv;b.rotation.z=w*.14;b.rotation.x=m.wind*-.45+m.str*.9;f[0].position.y=Math.max(0,w)*.18;f[1].position.y=Math.max(0,-w)*.18}}}},
  bat:{n:'그늘 박쥐',hp:22,at:8,ex:10,sp:3.5,r:.5,rg:1.2,fly:1.15,c:['#7a5aa8','#5a5f9a','#4a3a6a','#8a3040'],
    mk(c){const g=new THREE.Group(),cone=(x,rz)=>{const q=new THREE.ConeGeometry(.12,.32,6);q.rotateZ(rz);q.translate(x,.36,0);return[q,c]},b=MM([sphG(.36,0,0,0,c),cone(-.17,.25),cone(.17,-.25),...eyeW(-.13,.07,.29,.085),...eyeW(.13,.07,.29,.085),sphG(.03,-.06,-.13,.34,'#fff',1,1.8,1),sphG(.03,.06,-.13,.34,'#fff',1,1.8,1)]);
      const W=[-1,1].map(s=>{const h=new THREE.Shape();h.moveTo(0,.15);h.lineTo(s*.55,.42);h.lineTo(s*1.0,.1);h.lineTo(s*.72,.02);h.lineTo(s*.6,-.2);h.lineTo(s*.36,-.04);h.lineTo(s*.18,-.22);h.lineTo(0,-.1);const q=new THREE.Mesh(new THREE.ShapeGeometry(h),new THREE.MeshStandardMaterial({color:c,side:THREE.DoubleSide,roughness:.8}));q.position.x=s*.26;b.add(q);return q});b.position.y=1.5;g.add(b);
      return{g,b,an(t,m){const f=Math.sin(t*15)*.75;W[0].rotation.y=f;W[1].rotation.y=-f;b.position.y=1.45+Math.sin(t*3)*.18+m.wind*.4-m.str*.7}}}},
  skel:{n:'해골 병사',hp:52,at:12,ex:17,sp:2.3,r:.55,rg:1.9,c:['#f1ead9','#f1ead9','#e6e4ee','#ffcfb8'],
    mk(c){const g=new THREE.Group(),b=new THREE.Group(),L=[sphG(.36,0,1.62,0,c,1,.95,1),boxG(.34,.16,.30,0,1.32,.05,c),sphG(.10,-.13,1.62,.29,'#1a1418',1,1.1,.6),sphG(.10,.13,1.62,.29,'#1a1418',1,1.1,.6),sphG(.03,-.13,1.62,.35,'#ff5a4a'),sphG(.03,.13,1.62,.35,'#ff5a4a'),cyl(.06,.06,.7,.95,c),boxG(.34,.10,.20,0,.60,0,c)];for(let i=0;i<3;i++)L.push(boxG(.50-i*.07,.07,.26,0,1.14-i*.15,0,c));b.add(MM(L));
      const lg=[-1,1].map(s=>{const q=MM([boxG(.11,.56,.11,0,-.28,0,c),boxG(.16,.08,.28,0,-.55,.06,c)]);q.position.set(s*.13,.58,0);b.add(q);return q}),ar=[-1,1].map(s=>{const M_=[boxG(.10,.55,.10,0,-.26,0,c)];if(s>0){const bl=new THREE.BoxGeometry(.09,1.15,.03);bl.rotateX(1.5708);bl.translate(0,-.52,.62);M_.push([bl,'#c9d2dc']);const gd=new THREE.BoxGeometry(.30,.07,.07);gd.translate(0,-.52,.08);M_.push([gd,'#c29a3a'])}const q=MM(M_);q.position.set(s*.32,1.20,0);b.add(q);return q});g.add(b);
      return{g,b,an(t,m){const w=Math.sin(t*8)*.6*m.mv;lg[0].rotation.x=w;lg[1].rotation.x=-w;ar[0].rotation.x=-w*.7;ar[1].rotation.x=-.3-m.wind*2.2+m.str*1.3;b.position.y=Math.abs(w)*.05}}}},
  golem:{n:'바위 골렘',hp:95,at:17,ex:26,sp:1.35,r:.95,rg:1.9,heavy:1,c:['#8a8f86','#9a8878','#737a8c','#5a4038'],
    mk(c,l){const g=new THREE.Group(),b=new THREE.Group(),e=l?'#ffb02a':'#7ef0ff',ic=(r,x,y,z,k,sx=1,sy=1,sz=1)=>{const q=new THREE.IcosahedronGeometry(r,1);q.scale(sx,sy,sz);q.translate(x,y,z);q.computeVertexNormals();return[q,k]},b0=MM([ic(.72,0,1.25,0,c,1.1,.95,.85),ic(.36,0,2.02,.12,c),sphG(.07,-.14,2.05,.44,e),sphG(.07,.14,2.05,.44,e),sphG(.14,0,1.3,.62,e,1,1,.5)],{flatShading:true,roughness:.95});b.add(b0);
      const lg=[-1,1].map(s=>{const q=MM([ic(.32,0,-.3,0,c,.9,1.3,1)],{flatShading:true,roughness:.95});q.position.set(s*.38,.68,0);b.add(q);return q}),ar=[-1,1].map(s=>{const q=MM([ic(.27,0,-.35,0,c,.9,1.5,.9),ic(.36,0,-.95,.05,c)],{flatShading:true,roughness:.95});q.position.set(s*.92,1.62,0);b.add(q);return q});g.add(b);
      return{g,b,an(t,m){const w=Math.sin(t*5)*.45*m.mv;lg[0].rotation.x=w;lg[1].rotation.x=-w;const a=-m.wind*2.6+m.str*.5;ar[0].rotation.x=-w*.6+a;ar[1].rotation.x=w*.6+a;b.rotation.x=m.str*.25-m.wind*.12;b.position.y=Math.abs(w)*.1}}}},
  imp:{n:'불도깨비',hp:38,at:13,ex:18,sp:2.2,r:.5,rg:7.5,shoot:1,c:['#e0503a','#e0503a','#7a4ad0','#ff5a2a'],
    mk(c){const g=new THREE.Group(),horn=(s)=>{const q=new THREE.ConeGeometry(.09,.34,7);q.rotateZ(-s*.35);q.translate(s*.22,1.30,0);return[q,'#ffe9b8']},b=MM([sphG(.46,0,.78,0,c,1,1.05,.92),horn(-1),horn(1),...eyeW(-.16,.88,.37,.095),...eyeW(.16,.88,.37,.095),boxG(.24,.05,.05,0,.62,.43,'#3a1010'),sphG(.13,-.18,.24,.05,c,1,1.4,1.2),sphG(.13,.18,.24,.05,c,1,1.4,1.2)]);const h=[-1,1].map(s=>{const q=MM([sphG(.12,0,-.16,0,c,.8,1.7,.8)]);q.position.set(s*.46,.88,0);b.add(q);return q});const f=new THREE.Sprite(new THREE.SpriteMaterial({map:FLAME[0].material.map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));f.position.set(0,1.75,.1);f.scale.setScalar(.01);b.add(f);g.add(b);
      return{g,b,an(t,m){b.position.y=Math.abs(Math.sin(t*7))*.12*m.mv;const u=-m.wind*2.8;h[0].rotation.x=u;h[1].rotation.x=u;f.scale.setScalar(.01+m.wind*1.0)}}}},
};
const BOSS=[['slime','왕슬라임','#4fd06a'],['mush','버섯 대왕','#d8405a'],['skel','해골 장군','#f6efdc'],['golem','용암 골렘','#4a302a']];
const RPOOL=[];                                             // 바닥 경고 원, 충격파 고리
const ringG=new THREE.RingGeometry(.86,1,48);ringG.rotateX(-Math.PI/2);const discG=new THREE.CircleGeometry(1,40);discG.rotateX(-Math.PI/2);
for(let i=0;i<10;i++){const a=new THREE.Mesh(ringG,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,depthWrite:false,fog:false})),b=new THREE.Mesh(discG,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,depthWrite:false,fog:false}));a.visible=b.visible=false;SC.add(a,b);RPOOL.push({a,b,t:9})}
let rpI=0;function ringFx(x,z,r,c,l,warn){const q=RPOOL[rpI++%RPOOL.length];Object.assign(q,{x,z,r,l,warn,t:0});q.a.material.color.set(c);q.b.material.color.set(c);q.a.visible=q.b.visible=true;for(const o of[q.a,q.b])o.position.set(x,.05+rpI%10*.004,z);return q}
const barM=c=>new THREE.SpriteMaterial({color:c,depthTest:false,fog:false,transparent:true});
function spawnMon(t,x,z,boss){
  const K=MON[t],th=run.theme,s=run.stage,loop=Math.floor((s-1)/12),deep=Math.pow(1.045,Math.max(0,s-8)),o=K.mk(boss?boss[2]:K.c[th],th===3),k=boss?2.3:K.heavy?1:.95+Math.random()*.15,hp=Math.round(K.hp*1.7*(1+.52*(s-1)+.035*(s-1)*(s-1))*(1+.25*loop)*deep*(boss?8:1));
  o.g.scale.setScalar(.01);o.g.position.set(x,0,z);SC.add(o.g);
  if(boss){const h=new THREE.Mesh(merge(HSHAPE.crown()),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.3,emissive:'#3a3010'}));h.position.y={slime:.95,mush:1.22,skel:1.90,golem:2.32}[t];h.scale.setScalar(t==='golem'?.9:.8);o.b.add(h)}
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.4),new THREE.MeshBasicMaterial({map:shadowT,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.03;sh.scale.setScalar(K.r*1.1);o.g.add(sh);
  const m={...o,t,K,boss,k,x,z,vx:0,vz:0,hp,mh:hp,at:K.at*1.35*(1+.36*(s-1)+.038*(s-1)*(s-1))*(1+.2*loop)*deep*(boss?1.5:1),ex:Math.round(K.ex*(1+.22*(s-1))*(boss?9:1)),r:K.r*k,rg:K.rg*(boss?1.55:1),yaw:Math.random()*6,st:'in',tm:0,cd:.6+Math.random()*1.2,mv:0,wind:0,str:0,stun:0,slow:0,burn:0,ph:Math.random()*9,fl:0,mats:[]};
  o.g.traverse(q=>{if(q.isMesh&&q.material.emissive&&!m.mats.includes(q.material))m.mats.push(q.material)});
  m.bar=[new THREE.Sprite(barM('#2a1c1c')),new THREE.Sprite(barM('#f0523f'))];m.bar.forEach((q,i)=>{q.center.set(0,.5);q.renderOrder=20+i;q.visible=false;SC.add(q)});RPG.M.push(m);puff(x,z,4,.8);return m}
function removeMon(m){SC.remove(m.g);m.bar.forEach(b=>{SC.remove(b);b.material.dispose()});m.g.traverse(q=>{if(q.isMesh){q.geometry.dispose();q.material.dispose()}});const i=RPG.M.indexOf(m);if(i>=0)RPG.M.splice(i,1)}

/* ========== 20. 피해 숫자, 검기, 투사체, 전리품 ========== */
const NUM=[];
function num(x,y,z,s,c,big){const q=NUM.find(n=>n.t>=n.l)||NUM[0];Object.assign(q,{x:x+rr(.35),y,z:z+rr(.35),t:0,l:big?1:.75,big});q.e.textContent=s;q.e.style.color=c;q.e.style.fontSize=(big?34:22)+'px';q.e.hidden=false}
function numStep(dt){for(const q of NUM){if(q.t>=q.l)continue;q.t+=dt;if(q.t>=q.l){q.e.hidden=true;continue}const u=q.t/q.l;va.set(q.x,q.y+1.3*Math.sin(Math.min(1,u*1.3)*1.57),q.z).project(CAM);const s=q.big?1+.7*Math.max(0,1-u*6):1+.35*Math.max(0,1-u*7);q.e.style.transform=`translate(${(va.x+1)/2*innerWidth}px,${(1-va.y)/2*innerHeight}px) translate(-50%,-50%) scale(${s})`;q.e.style.opacity=u>.65?(1-u)/.35:1}}
const TRN=44,TRH=11,trG=new THREE.BufferGeometry(),trP=new Float32Array(TRN*6),trC=new Float32Array(TRN*8),trI=[];for(let i=0;i<TRN-1;i++){const a=i*2;trI.push(a,a+1,a+2,a+2,a+1,a+3)}
trG.setAttribute('position',new THREE.BufferAttribute(trP,3));trG.setAttribute('color',new THREE.BufferAttribute(trC,4));trG.setIndex(trI);
const TRAIL=new THREE.Mesh(trG,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,fog:false}));TRAIL.frustumCulled=false;TRAIL.visible=false;SC.add(TRAIL);
const trH=[];const trCol=new THREE.Color();
function trailStep(on){
  if(on&&D.armed){const a=WPN.localToWorld(V(0,wLen*1.04,0)),b=WPN.localToWorld(V(0,wLen*.35,0));trH.unshift([a,b]);if(trH.length>TRH)trH.pop()}else if(trH.length){trH.pop();trH.pop()}
  TRAIL.visible=trH.length>2;if(!TRAIL.visible)return;const e=S.eq.w&&S.eq.w.el;trCol.set(e?EL[e][1]:'#fff3c8');
  const n=trH.length-1,cr=(a,b,c,d,t)=>.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);        // 표본 사이를 곡선으로 이음
  for(let i=0;i<TRN;i++){const u=i/(TRN-1)*n,k=Math.min(n-1,Math.floor(u)),t=u-k,H=j=>trH[cl(j,0,n)],f=(1-i/(TRN-1))**1.4;for(let e=0;e<2;e++){const a=H(k-1)[e],b=H(k)[e],c=H(k+1)[e],d=H(k+2)[e];trP[i*6+e*3]=cr(a.x,b.x,c.x,d.x,t);trP[i*6+e*3+1]=cr(a.y,b.y,c.y,d.y,t);trP[i*6+e*3+2]=cr(a.z,b.z,c.z,d.z,t)}trC.set([trCol.r,trCol.g,trCol.b,f*.9,trCol.r,trCol.g,trCol.b,f*.12],i*8)}
  trG.attributes.position.needsUpdate=trG.attributes.color.needsUpdate=true}
const SHOT=[],FALL=[],LOOT=[];
function shoot(m,a,sp=6.2){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:FLAME[0].material.map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));s.scale.setScalar(1.15);s.position.set(m.x,1.2,m.z);SC.add(s);SHOT.push({s,vx:Math.sin(a)*sp,vz:Math.cos(a)*sp,t:0,at:m.at})}
const beamT=canvasTex(16,64,x=>{const g=x.createLinearGradient(0,0,0,64);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.95)');x.fillStyle=g;x.fillRect(4,0,8,64)});
function drop(k,x,z,v){
  const g=new THREE.Group();let m;
  if(k==='gold')m=MM([cyl(.17,.17,.05,.2,'#ffcf3a',14),cyl(.17,.17,.05,.27,'#ffdf6a',14)],{metalness:.3,roughness:.3,emissive:'#6a4a00'});
  else if(k==='pot')m=MM([sphG(.2,0,.25,0,'#f0405a'),cyl(.07,.07,.16,.48,'#fbe9e9'),cyl(.09,.09,.06,.58,'#9a6a3a')],{roughness:.2,emissive:'#4a0a14'});
  else{m=MM(({w:()=>[boxG(.10,.85,.05,0,.55,0,RAR[v.r][1],.6),boxG(.36,.08,.08,.16,.30,0,'#8a6a3a',.6)],c:()=>[boxG(.42,.44,.18,0,.36,0,RAR[v.r][1]),boxG(.70,.16,.16,0,.50,0,RAR[v.r][1])],h:()=>[cyl(.12,.26,.30,.32,RAR[v.r][1]),cyl(.36,.36,.05,.17,RAR[v.r][1])],n:()=>[(()=>{const q=new THREE.TorusGeometry(.2,.045,8,20);q.translate(0,.4,0);return[q,RAR[v.r][1]]})(),sphG(.09,0,.17,.04,'#fff')]})[v.s](),{emissive:RAR[v.r][1],emissiveIntensity:.25});
    if(v.r>0){const b=new THREE.Mesh(new THREE.PlaneGeometry(.5,3.2+v.r),new THREE.MeshBasicMaterial({map:beamT,color:RAR[v.r][1],transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));b.position.y=1.6+v.r*.5;g.add(b);g.beam=b}}
  g.add(m);g.position.set(x,.3,z);SC.add(g);const a=Math.random()*6.28;LOOT.push({g,m,k,v,t:0,vy:5.5,vx:Math.cos(a)*1.8,vz:Math.sin(a)*1.8})}
const rollR=b=>{const q=Math.random()*100,[a,c,d,e]=b?[2.5,11,40,82]:[1.2,5,17,46];return q<a?4:q<c?3:q<d?2:q<e?1:0};
function lootFrom(m){
  const s=run.stage;for(let i=0;i<(m.boss?7:Math.random()<.75?1:0);i++)drop('gold',m.x,m.z,Math.round((3+s*1.6)*(.8+Math.random()*.5)));
  if(Math.random()<(m.boss?1:.07))drop('pot',m.x,m.z);
  for(let i=0;i<(m.boss?3:Math.random()<.17?1:0);i++)drop('item',m.x,m.z,makeItem(pick(['w','c','h','n','w','c']),Math.max(1,s+rint(-1,1)),m.boss&&i===0?Math.max(2,rollR(1)):rollR(m.boss)))}
function lootStep(dt){
  for(let i=LOOT.length;i--;){const l=LOOT[i],p=l.g.position;l.t+=dt;if(p.y>0||l.vy>0){l.vy-=18*dt;p.y=Math.max(0,p.y+l.vy*dt);p.x+=l.vx*dt;p.z+=l.vz*dt;if(p.y<=0)l.vy=0}
    l.m.rotation.y+=dt*2.2;if(l.g.beam)l.g.beam.rotation.y=Math.atan2(CAM.position.x-p.x,CAM.position.z-p.z);
    const d=Math.hypot(p.x-D.x,p.z-D.z);if(l.t>.55&&d<(run.phase==='clear'?30:2.6)&&!P.dead){const q=Math.min(1,dt*(d<1.2?20:9));p.x+=(D.x-p.x)*q;p.z+=(D.z-p.z)*q;
      if(d<.8){if(l.k==='gold'){S.g+=l.v;sfx('coin');num(p.x,1.6,p.z,'+'+l.v,'#ffd95a')}else if(l.k==='pot'){S.pot=Math.min(9,S.pot+1);sfx('coin');num(p.x,1.6,p.z,'물약 +1','#ff9aa8')}
        else{S.bag.push(l.v);run.got.push(l.v);sfx(l.v.r>2?'rare':'item');if(S.bag.length>30){const L=S.bag.filter(i=>i.r<2),w=(L.length?L:S.bag).reduce((a,b)=>worth(b)<worth(a)?b:a);S.g+=price(w);S.bag=S.bag.filter(i=>i!==w);toast(`가방이 가득 차서 ${w.n} 팔았어요 +${price(w)}골드`,RAR[w.r][1])}else toast(l.v.n,RAR[l.v.r][1]);save();$('bagB').classList.toggle('new',worth(l.v)>worth(S.eq[l.v.s]))}
        killLoot(i);rhud()}}}}
const killLoot=i=>{const l=LOOT[i];SC.remove(l.g);l.g.traverse(q=>{if(q.isMesh){q.geometry.dispose();q.material.dispose()}});LOOT.splice(i,1)};
let toastT=0;const toast=(s,c)=>{const e=$('toast');e.textContent=s;e.style.bottom=$('bagP').hidden?'':'26px';e.style.color=c||'#fffaf2';e.className='';void e.offsetWidth;e.className='go'};

/* ========== 21. 전투 ========== */
const nearest=(x,z,r)=>{let b=null,d=r;for(const m of RPG.M){if(m.st==='die'||m.st==='in')continue;const q=Math.hypot(m.x-x,m.z-z)-m.r;if(q<d){d=q;b=m}}return b};
function hit(m,mul,o={}){
  if(m.st==='die')return;const cr=Math.random()*100<ST.cr,d=Math.max(1,Math.round(ST.at*mul*(.9+Math.random()*.2)*(cr?1.8:1)));m.hp-=d;m.fl=1;
  const a=o.a??Math.atan2(m.x-D.x,m.z-D.z),kb=(o.kb??3.5)*(m.boss?.12:m.K.heavy?.45:1);m.vx+=Math.sin(a)*kb;m.vz+=Math.cos(a)*kb;
  if(!m.boss){if(o.stun)m.stun=Math.max(m.stun,o.stun);else if(!m.K.heavy||cr){m.stun=Math.max(m.stun,.22);if(m.st==='wind'&&(o.big||m.wind<.45)){m.st='go';m.cd=.4;m.wind=0}}}else if(o.stun)m.stun=Math.max(m.stun,.35);
  num(m.x,(m.K.fly?2:1.5)*m.k+.3,m.z,cr?d+'!':d,cr?'#ffb52e':'#ffffff',cr);
  for(let i=0;i<(cr?5:3);i++)spawn('star',m.x+rr(.3),1+rr(.4),m.z+rr(.3),Math.sin(a)*2+rr(2),1.5+Math.random()*1.5,Math.cos(a)*2+rr(2),.35,cr?.30:.2);
  if(!o.dot){sfx(cr?'crit':'hit');P.hitS=Math.max(P.hitS,cr?.085:.045);cam.shake=Math.max(cam.shake,cr?.42:o.big?.40:.22);P.mp=Math.min(ST.mp,P.mp+1.6);P.chain++;P.chainT=2.2;if(ST.le)P.hp=Math.min(ST.hp,P.hp+d*ST.le/100);
    const e=S.eq.w&&S.eq.w.el;if(e==='fire')m.burn=2.4;if(e==='ice')m.slow=2;if(e==='bolt'&&!o.ch&&Math.random()<.35){const q=RPG.M.filter(n=>n!==m&&n.st!=='die'&&Math.hypot(n.x-m.x,n.z-m.z)<4.5)[0];if(q){hit(q,mul*.5,{ch:1,kb:1});for(let i=0;i<5;i++)spawn('star',m.x+(q.x-m.x)*i/5,1.1,m.z+(q.z-m.z)*i/5,0,.4,0,.25,.25)}}}
  if(m.hp<=0)die(m);rhud()}
function die(m){m.st='die';m.tm=0;sfx(m.boss?'boom':'pop');puff(m.x,m.z,m.boss?10:4,1.1);for(let i=0;i<(m.boss?16:6);i++)spawn('star',m.x+rr(.5),1+rr(.6),m.z+rr(.5),rr(3.5),2+Math.random()*2.5,rr(3.5),.7,.34);gainExp(m.ex);lootFrom(m);if(m.boss){cam.shake=.9;P.slow=.25;P.slowT=.65}}
function gainExp(n){S.ex+=n;while(S.ex>=need(S.lv)){S.ex-=need(S.lv);S.lv++;S.sp++;calc();P.hp=ST.hp;P.mp=ST.mp;sfx('level');say('레벨 업!',true);ringFx(D.x,D.z,3.4,'#ffe27a',.7);for(let i=0;i<14;i++)spawn('star',D.x+rr(.8),.3+Math.random(),D.z+rr(.8),rr(.8),2.5+Math.random()*2,rr(.8),1,.36);const u=SK.findIndex((s,i)=>s.un===S.lv);if(u>=0){S.sk[u]=Math.max(1,S.sk[u]);later(.9,()=>toast(`새 스킬: ${SK[u].n}`,'#ffe27a'))}save();skillUI()}rhud()}
function hurt(d,x,z){
  if(P.inv>0||P.dead||run.phase!=='fight')return;d=Math.max(1,Math.round(d*(.9+Math.random()*.2)*(40/(40+ST.df))));P.hp-=d;P.inv=.65;P.chain=0;num(D.x,2.6,D.z,'-'+d,'#ff6a5a');sfx('hurt');cam.shake=Math.max(cam.shake,.4);const v=$('vig');v.className='';void v.offsetWidth;v.className='go';
  const a=Math.atan2(D.x-x,D.z-z);D.x+=Math.sin(a)*.25;D.z+=Math.cos(a)*.25;if(P.hp<=0){P.hp=0;P.dead=true;D.act=null;endAct();D.wantSit=true;run.phase='dead';sfx('lose');later(1.3,()=>{if(P.dead)result(false)})}rhud()}
const endAct=()=>{D.standW=0;D.spin=false;D.moveK=ST.mv;D.act=null;P.dash=null};
const ACTS={a1:.36,a2:.36,a3:.66,spin:1.0,dash:.34,howl:.62,rain:1.0};
function begin(k){D.act={k,t:0,d:ACTS[k]/(k[0]==='a'?ST.hs:1),hit:0,done:new Set()};D.wantSit=false;const push=D.wantT>T0-.08,near=nearest(D.x,D.z,k==='dash'?8:5.5);let m=near;if(push){m=null;let bs=9;for(const q of RPG.M){if(q.st==='die'||q.st==='in')continue;const e=Math.abs(angd(Math.atan2(q.x-D.x,q.z-D.z)-D.want)),d=Math.hypot(q.x-D.x,q.z-D.z)-q.r;if(e<.75&&d<(k==='dash'?8:5.5)&&d+e*3<bs){bs=d+e*3;m=q}}}D.act.yaw=m?Math.atan2(m.x-D.x,m.z-D.z):push?D.want:D.yaw;   // 미는 방향 먼저, 그 근처 적만 자동 조준
  D.act.y0=D.yaw;D.standW=k==='a3'||k==='spin'||k==='rain'?1:0;trH.length=0}
function attack(){if(P.dead||!rpgOn||paused)return;if(D.act){P.queue=.25;return}if(D.air||D.crouch>0)return;P.combo=P.comboT>0?P.combo%3+1:1;begin('a'+P.combo);P.queue=0;sfx('swing',P.combo)}
function cast(i){
  const s=SK[i],l=S.sk[i];if(P.dead||!rpgOn||paused||run.phase==='dead')return;if(!l){toast(`${s.un}레벨에 배워요`);return}if(P.cds[i]>0||(D.act&&D.act.k[0]!=='a'))return;if(D.air)return;
  if(P.mp<s.mp){toast('마나가 부족해요','#8ec5ff');return}
  P.mp-=s.mp;P.cds[i]=s.cd*ST.cd;endAct();begin(['spin','dash','howl','rain'][i]);sfx(['whirl','dash','howl','rain'][i]);if(i===2){D.bark=0;D.barks=2}if(i===1)P.inv=Math.max(P.inv,.45);rhud()}
function potion(){if(P.dead||P.pcd>0||!rpgOn)return;if(!S.pot){toast('물약이 없어요');return}if(P.hp>=ST.hp){toast('체력이 가득해요');return}S.pot--;P.pcd=1.2;const h=Math.round(ST.hp*.45);P.hp=Math.min(ST.hp,P.hp+h);num(D.x,2.6,D.z,'+'+h,'#8df08a',true);sfx('drink');for(let i=0;i<5;i++)spawn('heart',D.x+rr(.6),1+Math.random(),D.z+rr(.6),0,1.2,0,.9,.3);rhud();save()}
const area=(r,arc,mul,o,x=D.x,z=D.z,yaw=D.yaw)=>{for(const m of RPG.M.slice()){if(m.st==='die'||m.st==='in')continue;const d=Math.hypot(m.x-x,m.z-z)-m.r;if(d>r)continue;if(arc<3.1&&d>.35&&Math.abs(angd(Math.atan2(m.x-x,m.z-z)-yaw))>arc)continue;hit(m,mul,o)}};
function actStep(dt){
  const A=D.act,e=x=>ss(0,1,x);D.thrust=0;let hy=0,by=0,lg=0,hx=0;
  if(!A){D.headY*=1-damp(14,dt);D.bodyY*=1-damp(14,dt);D.headX*=1-damp(14,dt);D.lunge*=1-damp(14,dt);D.wx+=(.35-D.wx)*damp(12,dt);D.wa*=1-damp(12,dt);D.wy*=1-damp(12,dt);return}
  A.t+=dt;const u=Math.min(1,A.t/A.d),k=A.k,l=wLen;
  if(k!=='spin')D.yaw+=angd(A.yaw-D.yaw)*damp(26,dt);
  if(k==='a1'||k==='a2'){                                    // 입에 물고 좌우로 후려치기
    const s=k==='a1'?1:-1,q=u<.32?e(u/.32):1-2*e((u-.32)/.36);hy=s*1.05*Math.max(-1,q);by=s*.85*Math.max(-1,q);lg=.25*Math.sin(u*Math.PI);D.moveK=.35;
    if(!A.hit&&u>.46){A.hit=1;area(l+1.0,1.55,1,{kb:3.2,a:D.yaw-s*.5})}}
  else if(k==='a3'){                                         // 두 발로 서서 내려치기
    const q=u<.42?-1.0*e(u/.36):-1.0+3.05*e((u-.42)/.20);D.wx=q;D.wa=.12*Math.sin(u*3);lg=u<.42?-.30*e(u/.4):.55*e((u-.42)/.2)*(1-e((u-.75)/.25));D.moveK=.01;
    if(!A.hit&&u>.56){A.hit=1;const x=D.x+Math.sin(D.yaw)*(l*.8+.5),z=D.z+Math.cos(D.yaw)*(l*.8+.5);area(l+1.45,1.0,1.95,{kb:7,big:1});ringFx(x,z,1.7,'#ffeab0',.32);puff(x,z,3,.9);cam.shake=Math.max(cam.shake,.34);sfx('slam')}if(u>.8)D.standW=0}
  else if(k==='spin'){                                       // 서서 회전 베기
    D.spin=true;D.wx=1.45;D.wy=0;D.moveK=.5;const v=u<.12?u/.12:u>.88?(1-u)/.12:1;D.yaw+=dt*21*v;const n=Math.floor(u*6);if(n>A.hit&&n<6){A.hit=n;area(l+1.75,9,.70+S.sk[0]*.14,{kb:2.2});sfx('swing',2);ringFx(D.x,D.z,l+1.6,S.eq.w&&S.eq.w.el?EL[S.eq.w.el][1]:'#fff0c0',.24)}if(u>.9)D.standW=0}
  else if(k==='dash'){D.thrust=1;hx=.12;D.v=u<.8?19*(1):6;D.g=2;D.moveK=.01;for(const m of RPG.M.slice())if(!A.done.has(m)&&m.st!=='die'&&m.st!=='in'&&Math.hypot(m.x-D.x-Math.sin(D.yaw)*.9,m.z-D.z-Math.cos(D.yaw)*.9)<m.r+1.35){A.done.add(m);hit(m,1.5+S.sk[1]*.3,{kb:5,big:1})}if(Math.random()<dt*40)puff(D.x,D.z,1,.8);if(u>=1)D.v=4}
  else if(k==='howl'){hx=-.45;D.moveK=.01;lg=-.12;if(!A.hit&&u>.22){A.hit=1;ringFx(D.x,D.z,6.8,'#bfe6ff',.5);ringFx(D.x,D.z,4.6,'#ffffff',.4);area(6.8,9,.9+S.sk[2]*.25,{kb:9,stun:1.3+S.sk[2]*.2,big:1});cam.shake=.6}}
  else if(k==='rain'){hx=-.5;D.moveK=.01;D.wx=-.25;if(!A.hit&&u>.3){A.hit=1;D.bark=0;D.barks=2;const c=10+S.sk[3]*2;for(let i=0;i<c;i++){const m=RPG.M.filter(q=>q.st!=='die')[i%Math.max(1,RPG.M.length)],x=(m&&i%3<2?m.x:D.x)+rr(i%3<2?1.2:5.5),z=(m&&i%3<2?m.z:D.z)+rr(i%3<2?1.2:5.5);FALL.push({x,z,t:-i*.09,m:null})}}if(u>.85)D.standW=0}
  D.headY+=(hy-D.headY)*damp(40,dt);D.bodyY+=(by-D.bodyY)*damp(40,dt);D.headX+=(hx-D.headX)*damp(20,dt);D.lunge+=(lg-D.lunge)*damp(26,dt);
  if(k[0]==='a'&&u>.30&&u<.62&&D.v<2.4&&!D.stand)D.v=Math.max(D.v,2.2);
  if(u>=1){const w=k[0]==='a';endAct();if(w){P.comboT=.55;if(k==='a3'){P.comboT=0;P.combo=0}if(P.hold||P.queue>0)attack()}}
}
function fallStep(dt){for(let i=FALL.length;i--;){const f=FALL[i];f.t+=dt;if(f.t<0)continue;if(!f.m){f.m=new THREE.Mesh(boneG,BONE[0].m.material);f.m.scale.setScalar(2.4);f.m.castShadow=true;SC.add(f.m);f.sp=rr(9);ringFx(f.x,f.z,1.5,'#ffe9b0',.42,1)}const y=13*(1-(f.t/.42)**1.6);f.m.position.set(f.x,Math.max(.3,y),f.z);f.m.rotation.set(f.t*9,f.sp,f.t*7);if(f.t>.42){SC.remove(f.m);FALL.splice(i,1);ringFx(f.x,f.z,1.9,'#fff2c4',.26);puff(f.x,f.z,2,1);area(1.75,9,1.4+S.sk[3]*.25,{kb:3,big:1},f.x,f.z,0);sfx('slam')}}}
function monStep(dt){
  for(const m of RPG.M.slice()){
    m.tm+=dt;m.ph+=dt*(m.slow>0?.5:1);const p=m.g.position;
    if(m.st==='in'){const s=Math.min(1,m.tm*2.6);m.g.scale.setScalar(m.k*s*(1.7-.7*s));if(s>=1){m.st='go';m.tm=0}}
    if(m.st==='die'){const s=Math.max(0,1-m.tm*3.2);m.g.scale.set(m.k*s*(1+m.tm),m.k*s,m.k*s*(1+m.tm));m.g.rotation.z=m.tm*3;m.bar.forEach(b=>b.visible=false);if(m.tm>.32)removeMon(m);continue}
    if(m.burn>0){const b=m.burn;m.burn-=dt;if(Math.floor(b*1.6)>Math.floor(m.burn*1.6))hit(m,.18,{dot:1,kb:0});if(Math.random()<dt*9)spawn('drop',m.x+rr(.3),.9,m.z+rr(.3),0,1.4,0,.4,.14);if(m.st==='die')continue}
    m.slow=Math.max(0,m.slow-dt);m.stun=Math.max(0,m.stun-dt);m.fl=Math.max(0,m.fl-dt*7);const dx=D.x-m.x,dz=D.z-m.z,d=Math.hypot(dx,dz),a=Math.atan2(dx,dz),sp=m.K.sp*(m.boss?.8:1)*(m.slow>0?.5:1);let mv=0;
    if(m.stun<=0&&m.st!=='in'&&!P.dead){
      if(m.st==='go'){m.cd-=dt;m.yaw+=angd(a-m.yaw)*damp(7,dt);const reach=m.rg+m.r*.5;
        if(d>reach*(m.K.shoot?.9:.85)){mv=1;m.vx+=Math.sin(m.yaw)*sp*dt*9;m.vz+=Math.cos(m.yaw)*sp*dt*9}else if(m.K.shoot&&d<4){mv=.8;m.vx-=Math.sin(a)*sp*dt*7;m.vz-=Math.cos(a)*sp*dt*7}
        if(m.cd<=0&&d<reach+(m.K.shoot?0:.3)){m.st='wind';m.tm=0;m.sp_=m.boss&&Math.random()<.5;m.wt=m.boss?(m.sp_?1.0:.72):m.K.heavy?.75:.52;if(m.boss){m.tx=m.sp_?m.x:D.x;m.tz=m.sp_?m.z:D.z;m.tr=m.sp_?5.2:2.5;ringFx(m.tx,m.tz,m.tr,'#ff4a3a',m.wt,1)}else if(m.K.heavy){m.tx=m.x+Math.sin(a)*1.4;m.tz=m.z+Math.cos(a)*1.4;m.tr=1.7;ringFx(m.tx,m.tz,m.tr,'#ff6a4a',m.wt,1)}}}
      else if(m.st==='wind'){m.wind=Math.min(1,m.tm/m.wt);if(!m.boss&&!m.K.heavy)m.yaw+=angd(a-m.yaw)*damp(5,dt);if(m.tm>=m.wt){m.st='hit';m.tm=0;m.did=0}}
      else if(m.st==='hit'){m.wind=Math.max(0,m.wind-dt*9);m.str=Math.sin(Math.min(1,m.tm/.28)*Math.PI);
        if(!m.did&&m.tm>.09){m.did=1;if(m.K.shoot&&!m.boss)shoot(m,a);else if(m.tr){ringFx(m.tx,m.tz,m.tr,'#ffcf9a',.3);puff(m.tx,m.tz,5,1.1);sfx('slam');cam.shake=Math.max(cam.shake,.35);if(Math.hypot(D.x-m.tx,D.z-m.tz)<m.tr+.2&&D.y<.7)hurt(m.at*(m.sp_?1.25:1),m.tx,m.tz);if(m.boss&&m.sp_&&run.theme>=2)for(let i=0;i<8;i++)shoot(m,i*.785,5)}
          else{m.vx+=Math.sin(m.yaw)*5;m.vz+=Math.cos(m.yaw)*5;if(d<m.rg+m.r+.35&&D.y<.7)hurt(m.at,m.x,m.z)}}
        if(m.tm>.32){m.st='go';m.tm=0;m.str=0;m.tr=0;m.cd=(m.boss?1.0:.9)+Math.random()*.9;if(m.boss&&m.hp<m.mh*.5&&!m.call){m.call=1;say('부하를 부른다!');for(let i=0;i<3;i++)spawnMon(pick(THEME[run.theme].m),m.x+rr(3),m.z+rr(3))}}}
    }else if(m.stun>0){m.wind*=.8;if(m.stun>.4&&Math.random()<dt*6)spawn('star',m.x+rr(.4),2*m.k,m.z+rr(.4),0,.3,0,.4,.2)}
    m.mv+=(mv-m.mv)*damp(8,dt);const fr=Math.exp(-dt*(mv?8:6));m.x+=m.vx*dt;m.z+=m.vz*dt;m.vx*=fr;m.vz*=fr;
    for(const n of RPG.M)if(n!==m&&n.st!=='die'){const x=m.x-n.x,z=m.z-n.z,q=Math.hypot(x,z)||.01,w=(m.r+n.r)*.92;if(q<w){const f=(w-q)*.5*(m.boss?.1:1);m.x+=x/q*f;m.z+=z/q*f}}
    {const w=m.r+.55;if(d<w&&d>.01&&D.y<.7&&!(D.act&&D.act.k==='dash')){m.x-=dx/d*(w-d)*.7;m.z-=dz/d*(w-d)*.7}}
    const R0=Math.hypot(m.x,m.z);if(R0>D.arena){m.x*=D.arena/R0;m.z*=D.arena/R0}if(PARK.visible)for(const h of HIT){const x=m.x-h.x,z=m.z-h.z,q=Math.hypot(x,z)||.01;if(q<h.r+m.r*.7){m.x=h.x+x/q*(h.r+m.r*.7);m.z=h.z+z/q*(h.r+m.r*.7)}}
    p.set(m.x,0,m.z);m.g.rotation.y=m.yaw+(m.stun>0?Math.sin(m.ph*30)*.12:0);m.an(m.ph,m);
    for(const q of m.mats){q.emissive.set(m.fl>0?'#ffffff':m.slow>0?'#1a5a9a':m.wind>.5?'#a02010':'#000');q.emissiveIntensity=m.fl>0?m.fl*.42:m.slow>0?.5:m.wind*.6}
    const sb=!m.boss&&m.hp<m.mh&&m.st!=='in',y=(m.K.fly?2.35:m.t==='golem'?2.75:m.t==='skel'?2.25:1.65)*m.k;m.bar[0].visible=m.bar[1].visible=sb;if(sb){va.set(1,0,0).applyQuaternion(CAM.quaternion).multiplyScalar(-.55);m.bar[0].position.set(m.x+va.x,y,m.z+va.z);m.bar[1].position.copy(m.bar[0].position);m.bar[0].scale.set(1.1,.15,1);m.bar[1].scale.set(Math.max(.01,1.1*m.hp/m.mh),.11,1)}
  }
  for(let i=SHOT.length;i--;){const s=SHOT[i],p=s.s.position;s.t+=dt;p.x+=s.vx*dt;p.z+=s.vz*dt;s.s.material.rotation+=dt*6;let k=s.t>3.2;if(Math.hypot(p.x-D.x,p.z-D.z)<.75&&D.y<.9&&P.inv<=0&&!P.dead){hurt(s.at,p.x-s.vx,p.z-s.vz);k=true}if(k){SC.remove(s.s);s.s.material.dispose();SHOT.splice(i,1)}}
  for(const q of RPOOL)if(q.a.visible){q.t+=dt;const u=q.t/q.l;if(u>=1){q.a.visible=q.b.visible=false;continue}if(q.warn){q.a.scale.setScalar(q.r);q.b.scale.setScalar(Math.max(.01,q.r*u));q.a.material.opacity=.9;q.b.material.opacity=.30}else{const s=q.r*(1-(1-u)**3);q.a.scale.setScalar(s);q.b.scale.setScalar(s);q.a.material.opacity=(1-u)*.95;q.b.material.opacity=(1-u)*.16}}
}

/* ========== 22. 스테이지 ========== */
const THEME=[
  {n:'햇살 숲',m:['slime','slime','mush'],park:1,sky:'#ffffff',fog:HAZE,tint:[1,1,1],sun:['#fff0d6',3],hemi:1.75,f:[1.02,1,1],ar:24},
  {n:'노을 숲',m:['mush','bat','slime'],park:1,sky:'#ffb48a',fog:'#e8b490',tint:[1.05,.80,.62],sun:['#ffb070',2.7],hemi:1.2,f:[.98,.70,.82],ar:24},
  {n:'달빛 던전',m:['skel','bat','golem','skel'],sky:'#1a2240',fog:'#161b30',tint:[.85,.92,1.15],sun:['#a8c0ff',2.0],hemi:.95,f:[.62,.72,.80],ar:18.5,cool:1},
  {n:'용암 동굴',m:['imp','golem','skel','imp'],sky:'#3a120a',fog:'#2c0f0a',tint:[1.05,.85,.78],sun:['#ffb88a',2.4],hemi:.9,f:[.85,.62,.62],ar:18.5,lava:1}];
const HEMI=SC.children.find(c=>c.isHemisphereLight),run={stage:1,wave:0,waves:3,theme:0,phase:'none',t:0,got:[],kills:0};
function setTheme(i){
  const t=THEME[i];run.theme=i;PARK.visible=!!t.park;DUN.visible=!t.park;D.arena=t.ar;SKY.material.color.set(t.sky);SC.fog.color.set(t.fog);SC.fog.near=t.park?24:14;SC.fog.far=t.park?92:62;GR.uFogC.value.set(t.fog);TH.uStone.value=t.park?0:1;TH.uLava.value=t.lava?1:0;TH.uTint.value.setRGB(...t.tint);DL.color.set(t.sun[0]);DL.intensity=t.sun[1];HEMI.intensity=t.hemi;
  furU.uSunC.value.set(...(t.cool?[.80,.90,1.05]:t.lava?[1.05,.82,.66]:[1,.93*(i?.86:1),.81*(i?.74:1)])).multiplyScalar(t.f[0]);furU.uSky.value.setRGB(.66,.685,.72).multiplyScalar(t.f[1]);furU.uGnd.value.setRGB(.53,.515,.47).multiplyScalar(t.f[2]);if(t.lava)furU.uGnd.value.setRGB(.55,.30,.16)}
function clearField(){LATE.length=0;for(const m of RPG.M.slice())removeMon(m);for(let i=LOOT.length;i--;)killLoot(i);for(const s of SHOT)SC.remove(s.s);SHOT.length=0;for(const f of FALL)if(f.m)SC.remove(f.m);FALL.length=0;for(const q of RPOOL)q.a.visible=q.b.visible=false;for(const n of NUM){n.t=9;n.e.hidden=true}trH.length=0;TRAIL.visible=false}
function rpgStart(st){
  audio();start('free');keepWarm();$('pop').className='';rpgOn=true;show('play',true);show('rpg',true);$('play').classList.add('rp');run.stage=st||S.st;run.wave=0;run.got=[];run.phase='ready';run.t=1.3;clearField();setTheme(Math.floor((run.stage-1)/3)%4);
  Object.assign(P,{cds:[0,0,0,0],pcd:0,inv:0,combo:0,comboT:0,chain:0,hold:false,dead:false,hitS:0,slow:1,queue:0});wear();P.hp=ST.hp;P.mp=ST.mp;endAct();cam.mode='rpg';cam.yaw=Math.PI;cam.pit=.74;cam.zoom=1;camInit=true;D.x=0;D.z=-3;for(const L of LEGS){neutral(L,L.p);L.down=true}
  run.bossS=run.stage%3===0;$('boss').hidden=true;$('res').hidden=true;$('play').classList.remove('done');show('pauseB',true);$('shopTip').hidden=true;$('stg').textContent=`${run.stage}단계 ${THEME[run.theme].n}`;say(`${run.stage}단계`,true);skillUI();rhud();music(true)}
function wave(){
  run.wave++;const s=run.stage,t=THEME[run.theme],b=run.bossS&&run.wave===run.waves,n=b?3:3+Math.min(5,Math.floor((s+run.wave*2-1)/2)),mix=s>12&&t.park?[...t.m,'golem','imp']:t.m;
  const at=()=>{let x,z,k=0;do{const a=Math.random()*6.283,r=6+Math.random()*4;x=D.x+Math.cos(a)*r;z=D.z+Math.sin(a)*r;k++}while(k<30&&(Math.hypot(x,z)>D.arena-1||(PARK.visible&&HIT.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+1))));return[cl(x,-D.arena,D.arena),cl(z,-D.arena,D.arena)]};
  if(b){const B_=BOSS[run.theme];run.boss=spawnMon(B_[0],...at(),B_);$('boss').hidden=false;$('bossN').textContent=B_[1];say(`${B_[1]} 등장!`);sfx('boom');cam.shake=.6}
  else if(run.wave>1)say('몬스터가 더 온다!');
  for(let i=0;i<n;i++)later(i*.17,()=>{if(run.phase==='fight')spawnMon(pick(mix),...at())});run.spawnT=n*.17+.3;rhud()}
function result(win){
  run.phase=win?'clear':'dead';const e=$('res');e.hidden=false;P.hold=false;joyOff();$('play').classList.add('done');show('pauseB',false);$('toast').className='';$('resT').textContent=win?`${run.stage}단계 클리어!`:'바오가 지쳤어요';
  $('resS').textContent=win?(run.got.length?`얻은 장비 ${run.got.length}개`:'다음 단계로 가 볼까요?'):`${run.lost}골드를 잃었어요`;$('resN').textContent=win?'다음 단계':'다시 도전';$('resP').hidden=win||run.stage<2;save()}
function nextStage(){rpgStart(S.st)}
function rpgLeave(){clearField();rpgOn=false;P.hold=false;P.dead=false;endAct();D.act=null;D.stand=0;D.arena=0;D.moveK=1;for(const k of['headY','headX','bodyY','lunge','wa','wy','thrust'])D[k]=0;setWeapon(null);setTheme(0);D.arena=0;$('play').classList.remove('rp','done');show('pauseB',true);show('rpg',false);music(false);save();cam.shake=0}
const rpgTime=dt=>{if(P.slowT>0&&(P.slowT-=dt)<=0)P.slow=1;if(P.hitS>0){P.hitS-=dt;return dt*.06}return dt*P.slow};
function rpgInput(i){if(i.m>.1){D.want=Math.atan2(i.x,i.z);D.wantT=T0}if(P.dead||run.phase==='none')return{x:0,z:0,m:0};if(D.act&&D.act.k!=='spin'&&!(D.act.k==='a1'||D.act.k==='a2'))return{x:0,z:0,m:0};return i}
function rpgStep(dt){
  if(!rpgOn)return;TH.uTT.value=T0;for(let i=LATE.length;i--;){const l=LATE[i];if((l.t-=dt)<=0){LATE.splice(i,1);l.f()}}for(let i=0;i<FLAME.length;i++)FLAME[i].scale.setScalar(2.1+.35*Math.sin(T0*9+i*1.7)+.2*Math.sin(T0*23+i));
  for(let i=0;i<4;i++)P.cds[i]=Math.max(0,P.cds[i]-dt);P.pcd=Math.max(0,P.pcd-dt);P.inv=Math.max(0,P.inv-dt);P.queue=Math.max(0,(P.queue||0)-dt);if(!D.act)P.comboT=Math.max(0,P.comboT-dt);P.chainT-=dt;if(P.chainT<=0)P.chain=0;P.mp=Math.min(ST.mp,P.mp+dt*(3+S.lv*.25));
  if(P.hold&&!D.act)attack();if(!D.act)D.moveK=ST.mv;actStep(dt);trailStep(D.act&&(D.act.k[0]==='a'||D.act.k==='spin'||D.act.k==='dash'));monStep(dt);fallStep(dt);lootStep(dt);numStep(dt);
  const n=nearest(D.x,D.z,9);D.watch=n&&!D.act?{x:n.x,y:.8,z:n.z}:null;if(P.dead)D.watch=null;
  if(run.phase==='ready'){run.t-=dt;if(run.t<=0){run.phase='fight';wave()}}
  else if(run.phase==='fight'){run.spawnT-=dt;if(run.spawnT<=0&&!RPG.M.length&&!P.dead){if(run.wave<run.waves)wave();else{run.phase='clear';D.happy=6;$('boss').hidden=true;sfx('end');say('클리어!',true);S.st=run.stage+1;S.top=Math.max(S.top,S.st);const b=8+run.stage*5;S.g+=b;save();rhud();later(1.9,()=>{if(run.phase==='clear')result(true)})}}}
  else if(run.phase==='dead'&&!run.lostD){run.lost=Math.round(S.g*.1);S.g-=run.lost;run.lostD=true}
  if(run.phase!=='dead')run.lostD=false;
  {const e=$('arr');let far=null,any=false;for(const m of RPG.M){if(m.st==='die')continue;va.set(m.x,1,m.z).project(CAM);if(Math.abs(va.x)<.95&&Math.abs(va.y)<.92)any=true;else if(!far||m.boss)far=m}
   e.hidden=any||!far||run.phase!=='fight';if(!e.hidden){const ex=far.x-D.x,ez=far.z-D.z,sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),a=Math.atan2(ex*cy-ez*sy,-ex*sy-ez*cy),R1=Math.min(innerWidth,innerHeight)*.40;e.style.transform=`translate(${innerWidth/2+Math.sin(a)*R1}px,${innerHeight*.47-Math.cos(a)*R1}px) translate(-50%,-50%) rotate(${a}rad)`}}
  P.ui=(P.ui||0)-dt;if(P.ui<=0){P.ui=.1;rhud()}}

/* ========== 23. 화면: 체력, 스킬 버튼, 가방, 상점 ========== */
const pct=(e,v)=>{$(e).style.transform=`scaleX(${cl(v)})`};
function rhud(){if(!rpgOn)return;pct('hpB',P.hp/ST.hp);pct('mpB',P.mp/ST.mp);pct('exB',S.ex/need(S.lv));$('hpT').textContent=`${Math.ceil(P.hp)} / ${ST.hp}`;$('lvT').textContent=S.lv;$('gT').textContent=S.g;$('potN').textContent=S.pot;$('wv').textContent=run.phase==='clear'?'클리어':`${Math.max(1,run.wave)} / ${run.waves}`;
  $('combo').hidden=P.chain<3;$('combo').textContent=`${P.chain} 콤보`;if(run.boss&&!$('boss').hidden)pct('bossB',Math.max(0,run.boss.hp)/run.boss.mh);
  SK.forEach((s,i)=>{const b=$('sk'+i),c=P.cds[i],m=s.cd*ST.cd;b.style.setProperty('--c',c>0?(c/m*100)+'%':'0%');b.querySelector('i').textContent=c>0?Math.ceil(c):'';b.classList.toggle('no',!S.sk[i]||P.mp<s.mp)});$('bagB').classList.toggle('sp',S.sp>0)}
function skillUI(){$('sks').innerHTML=SK.map((s,i)=>`<button class="sk s${i}" id="sk${i}" data-k="${i}" aria-label="${s.n}"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round">${s.i}</svg><i></i>${S.sk[i]?'':`<em>${s.un}레벨</em>`}</button>`).join('')}
const ICO={w:'<path d="M18 3 9 12M18 3l3 .500-.500 3L12 15M7 11l6 6M9.500 14.500 4 20" fill="none"/>',c:'<path d="M8 4 3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3c-1 2-7 2-8 0z"/>',h:'<path d="M5 17C6 9 9 5 12 5s6 4 7 12zM3 17h18" />',n:'<path d="M5 4c0 9 3 12 7 12s7-3 7-12" fill="none"/><circle cx="12" cy="18" r="2.800"/>'};
const ico=(s,r)=>`<svg viewBox="0 0 24 24" fill="${RAR[r][1]}" stroke="#3b2a1e" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${ICO[s]}</svg>`;
const STN={at:'공격력',df:'방어력',hp:'체력',mp:'마나'};
const lines=i=>[...Object.keys(STN).filter(k=>i[k]).map(k=>`${STN[k]} +${Math.round(i[k]*upK(i))}`),...(i.el?[`${EL[i.el][0]} 속성`]:[]),...Object.keys(i.o).map(k=>`${OPT[k][0]} +${i.o[k]}${OPT[k][1]}`)].join(', ');
let bagTab='eq',sel=null;
function openBag(t){bagTab=t||'eq';sel=null;P.hold=false;if(rpgOn){paused=true}$('bagB').classList.remove('new');show('bagP',true);drawBag()}
function closeBag(){show('bagP',false);if(rpgOn&&$('menu').hidden)paused=false;save();rhud()}
function drawBag(){
  document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===bagTab));let h='';
  const top=`<p class="gold">골드 ${S.g}, 물약 ${S.pot}개</p>`;
  if(bagTab==='eq'){
    h=`<p class="gold">골드 ${S.g}</p><div class="slots">${Object.keys(SLOT).map(k=>{const i=S.eq[k];return`<button data-e="${k}" style="--r:${i?RAR[i.r][1]:'#cfc3b0'}">${i?ico(k,i.r):`<span>${SLOT[k]}</span>`}<small>${i?nm(i):'비어 있음'}</small></button>`}).join('')}</div><p class="st">공격력 ${Math.round(ST.at)}, 방어력 ${Math.round(ST.df)}, 체력 ${ST.hp}, 마나 ${ST.mp}, 치명타 ${ST.cr}%</p>`;
    const cur=sel&&(S.bag.find(i=>i.id===sel)||Object.values(S.eq).find(i=>i&&i.id===sel));
    if(cur){const on=S.eq[cur.s]&&S.eq[cur.s].id===cur.id,o=S.eq[cur.s],df=Math.round(worth(cur)-worth(o));h+=`<div class="det" style="--r:${RAR[cur.r][1]}"><b>${nm(cur)}</b><p>${RAR[cur.r][0]} ${SLOT[cur.s]}, ${cur.lv}레벨. ${lines(cur)}</p>${on?'':`<p>지금 것보다 ${df>=0?`<u class="up">${df}만큼 좋아요</u>`:`<u class="dn">${-df}만큼 약해요</u>`}</p>`}<div class="row">${on?`${(cur.up||0)<10?`<button class="go" data-x="up" ${S.g>=upCost(cur)?'':'disabled'}>강화 ${upCost(cur)}골드</button>`:'<span>강화 끝</span>'}${cur.s==='w'?'':`<button data-x="off">벗기</button>`}`:`<button class="go" data-x="on">입기</button><button data-x="sell">팔기 ${price(cur)}골드</button>`}</div></div>`}
    h+=`<div class="row"><button data-x="best">좋은 장비 자동으로 입기</button><button data-x="junk">일반·매직 모두 팔기</button></div><div class="grid">${S.bag.slice().sort((a,b)=>worth(b)-worth(a)).map(i=>`<button data-i="${i.id}" class="${sel===i.id?'on':''}" style="--r:${RAR[i.r][1]}" aria-label="${i.n}">${ico(i.s,i.r)}${worth(i)>worth(S.eq[i.s])?'<u class="up">↑</u>':''}</button>`).join('')||'<p>몬스터를 잡으면 장비가 나와요</p>'}</div>`;
  }else if(bagTab==='sk')h=`<p class="gold">남은 스킬 점수 ${S.sp}점</p>${SK.map((s,i)=>{const l=S.sk[i];return`<div class="skr"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${s.i}</svg><div><b>${s.n} ${l?`${l}단계`:''}</b><p>${l?s.d(l)+`. 마나 ${s.mp}, ${s.cd}초마다`:`${s.un}레벨에 배워요`}</p></div><button data-u="${i}" ${l&&l<10&&S.sp?'':'disabled'}>${l>=10?'최고':'올리기'}</button></div>`}).join('')}`;
  else h=top+[['pot','물약',18,'체력을 45% 채워요. 9개까지 들 수 있어요'],['box','장비 상자',70+S.st*30,'지금 단계에 맞는 장비가 하나 나와요'],['box2','고급 장비 상자',260+S.st*110,'레어 등급부터 나와요']].map(([k,n,c,d])=>`<div class="skr"><div><b>${n}</b><p>${d}</p></div><button data-b="${k}" data-c="${c}" ${S.g>=c&&!(k==='pot'&&S.pot>=9)?'':'disabled'}>${c}골드</button></div>`).join('')+(run.bought?`<div class="det" style="--r:${RAR[run.bought.r][1]}"><b>${run.bought.n}</b><p>${lines(run.bought)}</p></div>`:'');
  $('bagC').innerHTML=h}
const equip=i=>{const o=S.eq[i.s];S.bag=S.bag.filter(q=>q.id!==i.id);if(o)S.bag.push(o);S.eq[i.s]=i;wear()};
$('bagC').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;audio();
  if(d.i)sel=sel===d.i?null:d.i;else if(d.e)sel=S.eq[d.e]?S.eq[d.e].id:null;
  else if(d.x){const c=S.bag.find(i=>i.id===sel)||Object.values(S.eq).find(i=>i&&i.id===sel);
    if(d.x==='on'&&c){equip(c);sfx('equip')}if(d.x==='up'&&c&&(c.up||0)<10&&S.g>=upCost(c)){S.g-=upCost(c);c.up=(c.up||0)+1;calc();sfx('rare');toast(`${nm(c)} 강화 성공!`,RAR[c.r][1])}if(d.x==='off'&&S.bag.length>=30)toast('가방이 가득 찼어요');else if(d.x==='off'&&c){S.eq[c.s]=null;S.bag.push(c);wear()}if(d.x==='sell'&&c){S.g+=price(c);S.bag=S.bag.filter(i=>i.id!==c.id);sel=null;sfx('coin')}
    if(d.x==='best'){let n=0;for(const k in SLOT){const i=S.bag.filter(q=>q.s===k).sort((a,b)=>worth(b)-worth(a))[0];if(i&&worth(i)>worth(S.eq[k])){equip(i);n++}}if(n)sfx('equip');toast(n?`${n}개 갈아입었어요`:'지금 장비가 제일 좋아요')}
    if(d.x==='junk'){const j=S.bag.filter(i=>i.r<2&&worth(i)<=worth(S.eq[i.s])),g=j.reduce((a,i)=>a+price(i),0);S.bag=S.bag.filter(i=>!j.includes(i));S.g+=g;if(j.length)sfx('coin');sel=null;toast(j.length?`${j.length}개 팔아서 +${g}골드`:'팔 장비가 없어요')}}
  else if(d.u&&S.sp>0){S.sk[+d.u]++;S.sp--;sfx('item')}
  else if(d.b&&S.g>=+d.c){S.g-=+d.c;if(d.b==='pot'){S.pot++;sfx('coin')}else{const r=d.b==='box2'?Math.max(2,rollR(1)):rollR(0),i=makeItem(pick(['w','c','h','n']),Math.max(1,S.st),r);if(S.bag.length>=30){toast('가방이 가득 찼어요');S.g+=+d.c}else{S.bag.push(i);run.bought=i;sfx(r>2?'rare':'item')}}}
  save();drawBag();rhud()};
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{bagTab=b.dataset.t;sel=null;drawBag()});$('bagX').onclick=()=>closeBag();$('bagB').onclick=()=>openBag(S.sp>0&&!$('bagB').classList.contains('new')?'sk':'eq');
$('bRpg').onclick=()=>rpgStart();$('resN').onclick=()=>nextStage();$('resB').onclick=()=>openBag('eq');$('resShop').onclick=()=>openBag('shop');$('resH').onclick=home;$('resP').onclick=()=>rpgStart(run.stage-1);
{const a=$('atk'),on=e=>{e.preventDefault();audio();P.hold=true;a.setPointerCapture&&e.pointerId!==undefined&&a.setPointerCapture(e.pointerId);attack();a.classList.add('on')},off=()=>{P.hold=false;a.classList.remove('on')};a.addEventListener('pointerdown',on);for(const n of['pointerup','pointercancel','lostpointercapture'])a.addEventListener(n,off);
 $('sks').addEventListener('pointerdown',e=>{const b=e.target.closest('[data-k]');if(b){e.preventDefault();audio();cast(+b.dataset.k)}});$('pot').addEventListener('pointerdown',e=>{e.preventDefault();audio();potion()});$('rj').addEventListener('pointerdown',e=>{e.preventDefault();audio();rjump()})}
const rjump=()=>{if(D.act&&D.act.k[0]!=='a')return;endAct();if(jump())P.inv=Math.max(P.inv,.25)};
function rpgKey(k,e){if(k==='Space'){e.preventDefault();rjump()}else if(k==='KeyJ'||k==='Enter')attack();else if(k==='KeyK'||k==='Digit1')cast(0);else if(k==='KeyL'||k==='Digit2')cast(1);else if(k==='KeyU'||k==='Digit3')cast(2);else if(k==='KeyI'||k==='Digit4')cast(3);else if(k==='KeyH'||k==='Digit5')potion();else if(k==='KeyB')openBag('eq')}
/* 효과음과 배경 음악 */
Object.assign(SFX,{
  swing(n){hiss(AC.currentTime,'bandpass',n===3?420:800,1.3,.20,.02,n===3?.20:.12,n===3?1800:2600)},hit(){const t=AC.currentTime;hiss(t,'lowpass',1400,.8,.32,.002,.07,300);tone(t,'triangle',210,.22,.002,.09,80)},crit(){const t=AC.currentTime;hiss(t,'lowpass',2600,.8,.42,.002,.11,300);tone(t,'square',320,.14,.002,.12,70);tone(t,'triangle',1250,.12,.002,.10,600)},
  slam(){const t=AC.currentTime;tone(t,'sine',150,.42,.003,.20,42);hiss(t,'lowpass',500,.7,.35,.003,.14)},boom(){const t=AC.currentTime;tone(t,'sine',120,.55,.005,.55,30);hiss(t,'lowpass',800,.7,.5,.005,.5,120)},pop(){const t=AC.currentTime;tone(t,'triangle',520,.20,.003,.13,180);tone(t+.05,'triangle',880,.12,.003,.10,1300)},hurt(){tone(AC.currentTime,'sawtooth',420,.13,.005,.16,170)},
  coin(){const t=AC.currentTime;tone(t,'square',1180,.06,.003,.06);tone(t+.055,'square',1580,.06,.003,.10)},item(){const t=AC.currentTime;[660,880,1100].forEach((f,i)=>tone(t+i*.05,'triangle',f,.18,.004,.14))},rare(){const t=AC.currentTime;[523,784,1047,1319,1568].forEach((f,i)=>tone(t+i*.075,'triangle',f,.22,.005,.35))},equip(){const t=AC.currentTime;hiss(t,'bandpass',2600,2,.16,.004,.08);tone(t+.04,'triangle',700,.14,.004,.12)},
  level(){const t=AC.currentTime;[523,659,784,1047,1319].forEach((f,i)=>{tone(t+i*.085,'triangle',f,.24,.006,.40);tone(t+i*.085,'square',f/2,.05,.006,.25)})},drink(){const t=AC.currentTime;for(let i=0;i<3;i++)tone(t+i*.09,'sine',300+i*70,.18,.01,.07,480+i*80)},whirl(){hiss(AC.currentTime,'bandpass',500,1.2,.22,.1,.85,1600)},dash(){hiss(AC.currentTime,'bandpass',400,1.1,.30,.02,.32,3000)},howl(){SFX.bark(0);const t=AC.currentTime;tone(t,'sawtooth',260,.12,.05,.55,170);hiss(t,'lowpass',900,.8,.22,.03,.5,200)},rain(){const t=AC.currentTime;tone(t,'sine',1800,.10,.05,.8,400);SFX.bark(1)},lose(){const t=AC.currentTime;[392,349,311,262].forEach((f,i)=>tone(t+i*.17,'triangle',f,.20,.01,.30))}});
let musT=null,musN=0,musAt=0;const SONG=[[57,60,64,69],[53,57,60,65],[55,59,62,67],[52,56,59,64]],mf=n=>440*2**((n-69)/12);
function music(on){clearInterval(musT);musT=null;if(!on)return;musN=0;musAt=0;musT=setInterval(()=>{if(!AC||AC.state!=='running'||muted||paused||document.hidden){musAt=0;return}if(!musAt||musAt<AC.currentTime)musAt=AC.currentTime+.05;const bt=run.boss&&!$('boss').hidden,q=bt?.125:.15;while(musAt<AC.currentTime+.25){const b=Math.floor(musN/16)%4,s=musN%16,c=SONG[b],tr=[0,-2,-5,-3][run.theme];tone(musAt,'triangle',mf(c[[0,1,2,3,2,1,2,3][s%8]]+12+tr),.032,.004,q*1.1);if(s%4===0)tone(musAt,'sine',mf(c[0]-12+tr),.10,.006,q*2.6);if(s%8===4)hiss(musAt,'bandpass',1800,.8,.05,.002,.07);if(s%2===0)hiss(musAt,'highpass',7000,.7,.014,.002,.03);if(s===6||s===14)tone(musAt,'triangle',mf(c[3]+12+tr+(musN%64>47?2:0)),.030,.01,q*3);musAt+=q;musN++}},90)}
function rpgInit(){const h=$('nums');for(let i=0;i<22;i++){const e=document.createElement('b');e.hidden=true;h.appendChild(e);NUM.push({e,t:9,l:1})}calc();skillUI();setCloth(S.eq.c);setHat(S.eq.h);setNeck(S.eq.n);advText()}
const advText=()=>{$('bRpgS').textContent=S.lv>1||S.st>1?`${S.lv}레벨, ${S.st}단계부터`:'몬스터를 물리치고 장비를 모아요'};
// 몬스터·전리품 재질을 미리 만들어 두고 계속 들고 있기(등장할 때 끊기지 않게)
let KEEP=null;function keepWarm(){if(KEEP)return;KEEP=new THREE.Group();for(const k in MON)KEEP.add(MON[k].mk(MON[k].c[0],k==='golem').g);for(const a of[['gold',1],['pot',1],...['w','c','h','n'].map(s=>['item',{s,r:2}])]){drop(a[0],0,0,a[1]);const l=LOOT.pop();SC.remove(l.g);KEEP.add(l.g)}
  KEEP.add(new THREE.Sprite(barM('#fff')),new THREE.Sprite(new THREE.SpriteMaterial({map:FLAME[0].material.map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})),new THREE.Mesh(boneG,BONE[0].m.material));KEEP.traverse(o=>{if(o.isMesh)o.castShadow=true});try{R.compile(KEEP,CAM,SC)}catch(e){}}
/* ========== 24. 산책 놀이: 울타리 넘기, 나무 오르기, 강아지 친구들 ========== */
function walkCtx(){                                         // 지금 점프를 누르면 할 수 있는 일
  if(state!=='play'||rpgOn||mode!=='free'||D.busy)return null;if(D.climb)return D.climb.ph==='perch'?{k:'off'}:{k:D.climb.ph==='off'?'jump':'wait'};if(D.air||D.crouch>0)return null;
  let b=null,bd=3.6;for(const T of TREE){const dx=T.x-D.x,dz=T.z-D.z,d=Math.hypot(dx,dz)-T.s;if(!T.far&&d<bd&&Math.abs(angd(Math.atan2(dx,dz)-D.yaw))<(d<1.9?1.8:1.1)){bd=d;b=T}}
  if(b)return{k:'climb',T:b};
  const r=Math.hypot(D.x,D.z),out=D.out,a=Math.atan2(D.x,D.z)+(out?Math.PI:0),g=Math.abs(r-FENCE);if(r>12&&g<5&&Math.abs(angd(a-D.yaw))<1.05)return{k:'hop',g,yaw:a};
  return null}
function walkJump(){
  const c=walkCtx();if(!c)return false;if(c.k==='off'){climbOff(null);return true}if(c.k==='wait'||c.k==='jump')return true;
  if(c.k==='climb'){if(ball.held){ball.held=false;ball.state='rest'}climbStart(c.T);return true}
  // 꼭대기가 울타리 바로 위에 오도록 달리는 속도를 맞춤
  D.wantSit=false;D.crouch=.10;D.hop={yaw:c.yaw,v:cl(c.g/.60,3.0,8),out:!D.out};D.v=Math.max(D.v,D.hop.v*.8);if(ball.held)ball.home.set(D.x+Math.sin(c.yaw)*7,0,D.z+Math.cos(c.yaw)*7);hopSay=true;return true}
let hopSay=false,ctxT=0,visited=false;

/* ---------- 강아지 친구 ---------- */
const FSPEC=[
  {n:'초코',ga:'가',rang:'랑',at:[7,13],out:false,pitch:1.12,neck:{m:'heart'},len:1,tip:'#a8693c',root:'#6d3d1f',patch:'#c98d58'},
  {n:'까미',ga:'가',rang:'랑',at:[-15,-15],out:false,pitch:.86,neck:{m:'bell'},len:.92,tip:'#4c4543',root:'#1b1716',patch:'#6b625e'},
  {n:'보리',ga:'가',rang:'랑',at:[6,38],out:true,pitch:.72,neck:{m:'star'},len:.40,tip:'#e39a4c',root:'#b86a26',patch:'#fff4e2',shiba:true}];
const FR=[];const ctxGet=()=>({DOG,B,furU,LEGS,D,earV,LAG,LIDS,MOUTH,furGeo}),ctxSet=c=>{({DOG,B,furU,LEGS,D,earV,LAG,LIDS,MOUTH,furGeo}=c)};
let ME=null;const loveS=store.get('love',{});
function asFriend(f,fn){const me=ctxGet();ctxSet(f.c);guest=true;try{fn()}finally{guest=false;ctxSet(me)}}
function friendsInit(){
  for(const T of TREE)T.far=Math.hypot(T.x+Math.sin(T.branch)*PERCH*T.s,T.z+Math.cos(T.branch)*PERCH*T.s)>OUTR-.5;
  const G=bodyGeo(.082),n=G.P.length;
  for(const s of FSPEC){
    const f={s,st:'wander',t:1+Math.random()*3,cd:2,tx:s.at[0],tz:s.at[1],go:false,love:cl(loveS[s.n]|0,0,5),near:9,seen:0};
    const tip=rgb(s.tip),root=rgb(s.root),pt=rgb(s.patch),T=new Float32Array(n*3),R_=new Float32Array(n*3),src=G.fur.attributes.aTip.array;
    for(let i=0;i<n;i++){const p=G.P[i],g=[G.nor[3*i],G.nor[3*i+1],G.nor[3*i+2]],t=G.tags[i];let k=0;
      const ly=p[1]-HC[1],lz=p[2]-HC[2];
      if(s.shiba){k=t==='muzzle'?ss(.02,-.10,ly+.16):0;if(t==='head')k=Math.max(k,ss(-.12,-.26,ly)*ss(-.1,.1,lz));if(t==='bust'||t==='neck')k=Math.max(k,ss(.1,.6,g[2])*ss(1.75,1.5,p[1]));if(t==='body'||t==='rump')k=Math.max(k,ss(-.1,-.6,g[1]));if(t==='leg')k=Math.max(k,ss(.55,.30,p[1]));if(t==='paw')k=1;if(t==='tail'||t==='pom')k=Math.max(k,.5*ss(.0,-.6,g[2]));
        const e=Math.min(dd(p,[EYE[1].p[0]*.8,EYE[1].p[1]+.13,EYE[1].p[2]]),dd(p,[EYE[-1].p[0]*.8,EYE[-1].p[1]+.13,EYE[-1].p[2]]));k=Math.max(k,1-ss(.03,.065,e))}
      else k=t==='muzzle'?.55*ss(.1,-.1,ly+.2):t==='paw'?.5:t==='bust'?.35*ss(.2,.8,g[2]):0;
      const v=.92+.16*Math.abs(Math.sin(i*12.9898)*43758.5%1),a=mix(tip,pt,k),b=mix(root,pt,k*.9);for(let c=0;c<3;c++){T[3*i+c]=a[c]*v;R_[3*i+c]=b[c]}}
    const g=new THREE.InstancedBufferGeometry();g.setIndex(G.fur.index);for(const k in G.fur.attributes)g.setAttribute(k,G.fur.attributes[k]);g.setAttribute('aTip',new THREE.BufferAttribute(T,3));g.setAttribute('aRoot',new THREE.BufferAttribute(R_,3));if(s.shiba){const F=G.fur.attributes.aFur.array.slice();for(let i=0;i<n;i++)if(G.tags[i]==='ear'){F[4*i]=.02;F[4*i+1]=1}g.setAttribute('aFur',new THREE.BufferAttribute(F,4))}
    const u={};for(const k in furU){const v=furU[k].value;u[k]=['uSun','uSunC','uSky','uGnd','tS','tC'].includes(k)?furU[k]:{value:Array.isArray(v)?v.map(q=>q.clone()):v&&v.clone?v.clone():v}}u.uLenMul.value=s.len;u.uCloth.value=0;u.uTouch.value.set(0,0,0,0);
    f.c={DOG:new THREE.Group(),B:{},furU:u,LEGS:mkLegs(),D:mkDog(),earV:{L:[0,0],R:[0,0]},LAG:mkLag(),LIDS:[],MOUTH:null,furGeo:null};SC.add(f.c.DOG);
    asFriend(f,()=>{assemble({base:G.base,fur:g});f.c=ctxGet();
      const o=mkNeck(s.neck);o.position.set(0,1.63-BONES.neck.a[1],.71-BONES.neck.a[2]);o.rotation.x=-.95;B.neck.add(o);if(s.shiba){o.scale.setScalar(.78)}else o.scale.setScalar(.90)
      if(s.shiba){for(const q of['L','R']){const b=B['ear'+q];b.scale.setScalar(.02);b.position.x+=(q==='L'?1:-1)*.052;b.position.y-=.04}D.tailUp=-.55;for(const q of[1,-1]){const a=new THREE.ConeGeometry(.17,.29,20);a.scale(1,1,.6);const b=new THREE.ConeGeometry(.10,.19,14);b.scale(1,1,.4);b.translate(0,-.03,.066);const e=new THREE.Mesh(merge([[a,s.tip],[b,'#f7d9c2']]),new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#4a2c12'}));e.position.set(q*.225,HC[1]+.385-BONES.head.a[1],HC[2]-.03-BONES.head.a[2]);e.rotation.set(-.10,q*.25,-q*.26);B.head.add(e)}}
      D.x=s.at[0];D.z=s.at[1];D.out=s.out;D.yaw=Math.random()*6;D.wantSit=false;for(const L of LEGS)neutral(L,L.p);f.D=D;DOG.visible=false});
    FR.push(f)}
}
const barkF=f=>{const d=f.D;if(d.bark>1.6){d.bark=0;d.barks=0}};let curF=null;
function friendBark(n){if(curF){const v=cl(1.15-curF.near/20,.12,1);sfx('bark',n,curF.s.pitch,v)}}
const fSay=(f,t)=>{if(T0-f.seen>1.5){f.seen=T0;say(t)}};
function loveUp(f){if(f.love<5&&T0>(f.lv||0)){f.lv=T0+14;f.love++;loveS[f.s.n]=f.love;store.set('love',loveS);fSay(f,f.love===5?`${f.s.n}${f.s.rang} 단짝이 됐어요!`:`${f.s.n}${f.s.rang} 친해졌어요`)}}
const heartAtF=d=>spawn('heart',d.x+Math.sin(d.yaw)*.9+rr(.5),2.7+rr(.2),d.z+Math.cos(d.yaw)*.9+rr(.5),0,.9,0,1.3,.42);
const okSpot=(f,x,z)=>{const r=Math.hypot(x,z);return(f.s.out?r>FENCE+2.4&&r<OUTR-1.5:r<FENCE-3)&&!HIT.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+1.3)};
// 길에 나무가 있으면 옆으로 돌아가기
const steer=(d,x,z,m)=>{const l=Math.hypot(x,z)||1;let ux=x/l,uz=z/l,bt=Math.min(l,6),b=null;for(const h of HIT){const hx=h.x-d.x,hz=h.z-d.z,t=hx*ux+hz*uz,q=hx*uz-hz*ux;if(t>-.3&&t<bt+h.r&&Math.abs(q)<h.r+.95&&Math.hypot(hx,hz)-h.r<bt){bt=Math.hypot(hx,hz)-h.r;b=[hx,hz,q,h.r]}}
  if(b){const D0=Math.hypot(b[0],b[1]),a=Math.atan2(b[0],b[1])+(b[2]>0?-1:1)*Math.asin(cl((b[3]+1.15)/D0,-1,.999));ux=Math.sin(a);uz=Math.cos(a)}return{x:ux,z:uz,m}};
const slot=f=>{const L=FR.filter(o=>o.D.out===D.out&&['come','greet'].includes(o.st));return[0,.95,-.95][Math.max(0,L.indexOf(f))]};
function think(f,dt){                                       // 친구의 마음: 어슬렁 -> 인사 -> 놀자! -> 잡기 놀이 -> 쉬기
  const d=f.D,dx=D.x-d.x,dz=D.z-d.z,q=Math.hypot(dx,dz),ang=Math.atan2(dx,dz),same=D.out===f.s.out&&!D.climb&&!D.hop,stop={x:0,z:0,m:0},to=(x,z,m)=>steer(d,x-d.x,z-d.z,m),face=k=>{d.yaw+=angd(ang-d.yaw)*damp(k,dt)};
  f.near=q;f.t-=dt;f.cd-=dt;d.bowW=0;d.headX*=1-damp(8,dt);d.watch=q<11?{x:D.x+Math.sin(D.yaw)*.9,y:D.y+D.gy+1.9,z:D.z+Math.cos(D.yaw)*.9}:null;d.moveK=.88;
  if(f.st==='wander'){
    if(same&&q<9&&f.cd<=0&&!D.busy){f.st='come';f.t=9;d.wantSit=false;d.happy=3;barkF(f);fSay(f,`${f.s.n}${f.s.ga} 달려와요!`);return stop}
    if(!same&&q<12){if(D.climb&&q<9&&f.t<=0){f.t=4+Math.random()*3;barkF(f)}if(q<9){d.happy=Math.max(d.happy,.5);f.go=false;if(d.v<.3)face(3);return stop}}
    if(f.go){if(Math.hypot(f.tx-d.x,f.tz-d.z)<1||f.t<=0){f.go=false;f.t=1.5+Math.random()*4;if(Math.random()<.35)d.wantSit=true;return stop}return to(f.tx,f.tz,Math.random()<.002?.9:.42)}
    if(!d.wantSit&&f.t>.6)d.headX+=(.42-d.headX)*damp(3,dt);                        // 풀 냄새 맡기
    if(f.t<=0){d.wantSit=false;for(let i=0;i<14;i++){const a=Math.random()*6.28,r=4+Math.random()*8,x=f.s.at[0]*.5+d.x*.5+Math.cos(a)*r,z=f.s.at[1]*.5+d.z*.5+Math.sin(a)*r;if(okSpot(f,x,z)){f.tx=x;f.tz=z;f.go=true;f.t=8;break}}}
    return stop}
  if(f.st==='come'){if(!same||f.t<=0){f.st='wander';f.cd=4;f.t=1;return stop}const sl=slot(f),gx=D.x+Math.sin(D.yaw)*1.0+Math.sin(D.yaw+sl)*2.15,gz=D.z+Math.cos(D.yaw)*1.0+Math.cos(D.yaw+sl)*2.15,g=Math.hypot(gx-d.x,gz-d.z);if(D.v<2.2&&(g<.6||(q<3.2&&f.t<5))){f.st='greet';f.t=3;f.h=0;return stop}
    const behind=Math.abs(angd(Math.atan2(d.x-D.x,d.z-D.z)-D.yaw))>1.4;if(behind&&q<4){const s=Math.sign(angd(Math.atan2(d.x-D.x,d.z-D.z)-D.yaw))||1,a=D.yaw+s*1.45;return to(D.x+Math.sin(a)*3,D.z+Math.cos(a)*3,.75)}return to(gx,gz,g>4?.95:.6)}
  if(f.st==='greet'){face(7);d.happy=1;const u=3-f.t;d.headX+=(.20+.07*Math.sin(T0*9)-d.headX)*damp(9,dt);
    if(D.v<.4&&!D.act){D.greet=.3;D.happy=Math.max(D.happy,.6);if(q>3.15&&q<4.4)return{x:dx,z:dz,m:.25}}
    if(u>.7&&!f.h){f.h=1;sfx('sniff')}if(u>1.7&&f.h===1){f.h=2;sfx('sniff');for(let i=0;i<3;i++){heartAtF(d);heart()}loveUp(f)}
    if(f.t<=0||q>5.5){f.st='bow';f.t=1.25;barkF(f)}return stop}
  if(f.st==='bow'){face(6);d.happy=1;d.bowW=1;if(f.t<=0){f.st='run';f.t=f.play>0?f.play:15;f.play=0;f.nt=0;f.got=f.got||0;fSay(f,`${f.s.n} 잡기 놀이!`)}return stop}
  if(f.st==='run'){
    d.happy=1;if(f.t<=0||!same||q>19){f.st='rest';f.t=5;f.got=0;return stop}
    if(q<2.7&&f.t<14&&D.v>1){f.got=(f.got||0)+1;f.play=f.t;f.st='bow';f.t=1.1;D.happy=3;sfx('bone',false);fSay(f,`잡았다! ${f.got}번`);for(let i=0;i<2;i++){heartAtF(d);heart()}if(f.got===3)loveUp(f);barkF(f);return stop}
    if(q>9){face(4);if(d.bark>2.5)barkF(f);return stop}                             // 멀어지면 기다려 줌
    f.nt-=dt;if(f.nt<=0||Math.hypot(f.tx-d.x,f.tz-d.z)<1.6){f.nt=1.3;let bs=-1e9;for(let i=0;i<14;i++){const a=d.yaw+rr(4.4),r=5+Math.random()*4,x=d.x+Math.sin(a)*r,z=d.z+Math.cos(a)*r;if(!okSpot(f,x,z))continue;const s=Math.hypot(x-D.x,z-D.z)-Math.abs(angd(a-d.yaw))*1.6-Math.max(0,Math.hypot(x-f.s.at[0],z-f.s.at[1])-14)*.5;if(s>bs){bs=s;f.tx=x;f.tz=z}}}
    return to(f.tx,f.tz,q<5?1:.7)}
  if(f.st==='rest'){d.wantSit=true;if(q<9&&d.v<.3&&d.sit<.5)face(4);if(f.t<=0){f.st='wander';f.cd=16;f.t=2;d.wantSit=false}return stop}
  return stop}
const SEP=[[1.12],[.25],[-.72]];
function sepDogs(a,b,k){                                    // 몸통 원 두 개씩으로 서로 밀어내기
  if(a.out!==b.out||a.gy>.5||b.gy>.5||a.y>1.2)return;for(const[p]of SEP)for(const[r]of SEP){const x=b.x+Math.sin(b.yaw)*r-a.x-Math.sin(a.yaw)*p,z=b.z+Math.cos(b.yaw)*r-a.z-Math.cos(a.yaw)*p,q=Math.hypot(x,z)||.01,w=.94;if(q<w){const f=(w-q)/q;b.x+=x*f*k;b.z+=z*f*k;a.x-=x*f*(1-k);a.z-=z*f*(1-k)}}}
function walkStep(dt){
  const on=state==='play'&&mode==='free'&&!rpgOn;let nf=null;
  D.greet=Math.max(0,(D.greet||0)-dt);if(!rpgOn){const g=D.greet>0?.17+.06*Math.sin(T0*8+1):0;D.headX+=(g-D.headX)*damp(7,dt)}
  const jl=on?walkCtx():null,lb=jl?{climb:'오르기',hop:'넘기',off:'내리기',wait:'오르기',jump:'점프'}[jl.k]:'점프';if($('jL').textContent!==lb){$('jL').textContent=lb;$('jL').parentNode.classList.toggle('flip',lb==='내리기')}
  if(D.hop===null&&hopSay&&!D.air&&D.crouch<=0){hopSay=false;if(D.out){say(visited?'울타리 밖이에요':'울타리 밖 들판에 나왔어요!');visited=true;D.happy=3}else say('공원으로 돌아왔어요')}
  for(const f of FR){
    if(!on){f.c.DOG.visible=false;continue}
    const d=f.D,q=Math.hypot(d.x-D.x,d.z-D.z);va.set(d.x,1.2,d.z).sub(CAM.position);CAM.getWorldDirection(vb);const dep=va.dot(vb),vis=q<44&&dep>-2&&va.length()<62;
    curF=f;const inp=think(f,dt);sepDogs(D,d,D.v>.5?.75:1);
    asFriend(f,()=>{drive(inp,dt);DOG.visible=vis;if(vis){const L=dep<9?13:dep<17?9:dep<30?6:4,n=Math.max(3,Math.min(L,Math.round(L*layersMe/24)));if(furU.uN.value!==n)setLayers(n);animate(T0+f.s.pitch*9,dt)}});
    if(q<6&&(!nf||q<nf.near))nf=f;if(on&&q<6.5&&!D.watch&&D.v<4&&!D.climb)D.watch={x:d.x+Math.sin(d.yaw)*.9,y:1.9,z:d.z+Math.cos(d.yaw)*.9};
  }
  for(let i=0;i<FR.length;i++)for(let j=i+1;j<FR.length;j++)if(on)sepDogs(FR[i].D,FR[j].D,.5);
  {const g=on&&D.v<1.2&&FR.filter(f=>f.st==='greet'||f.st==='bow').length;if(!g)cam.side=null;else if(cam.side==null){const b=D.yaw+Math.PI,s=angd(cam.yaw-b)<0?-1:1;cam.side=b+s*1.05}}
  curF=null;const e=$('tag');if(nf&&on&&T0-sayT>1.6){va.set(nf.D.x,3.35,nf.D.z).project(CAM);if(va.z<1&&Math.abs(va.x)<1&&Math.abs(va.y)<1){e.hidden=false;const t=nf.s.n+nf.love;if(e.dataset.t!==t){e.dataset.t=t;e.innerHTML=`${nf.s.n}<em>${'♥'.repeat(nf.love)}${'♡'.repeat(5-nf.love)}</em>`}e.style.transform=`translate(${(va.x+1)/2*innerWidth}px,${(1-va.y)/2*innerHeight}px) translate(-50%,-100%)`}else e.hidden=true}else if(!e.hidden)e.hidden=true;
}
SFX.sniff=()=>{for(let i=0;i<4;i++)hiss(AC.currentTime+i*.13,'bandpass',1500+i*120,1.8,.10,.02,.06,2100)};

function friendsReset(){for(const f of FR){const d=f.D;Object.assign(d,ZERO(),{x:f.s.at[0],z:f.s.at[1],out:f.s.out,yaw:Math.random()*6,wantSit:false,sit:0});Object.assign(f,{st:'wander',t:1+Math.random()*2,cd:2,go:false,play:0,got:0});for(const L of f.c.LEGS){L.p.set(d.x,0,d.z);L.down=false;L.step=0}}hopSay=false}
}
