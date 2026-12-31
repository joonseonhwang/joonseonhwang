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
uniform sampler2D tS,tC; uniform vec3 uSun,uSunC,uSky,uGnd; uniform float uN,uDens;
varying vec3 vRest,vN,vW,vTip,vRoot,vRN; varying vec4 vF; varying float vT;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)*37.);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){
  float t=vT;
  if(t>0.&&vF.x<.004)discard;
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
SC.add(new THREE.Mesh(new THREE.SphereGeometry(150,32,20),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,depthWrite:false,map:canvasTex(1024,512,(x,w,h)=>{
  const l=x.createLinearGradient(0,0,0,h);l.addColorStop(0,'#4fa9e0');l.addColorStop(.32,'#93d0ee');l.addColorStop(.47,'#cfeaf0');l.addColorStop(.505,HAZE);l.addColorStop(1,HAZE);x.fillStyle=l;x.fillRect(0,0,w,h);
  for(let i=0;i<15;i++){const cx=rnd()*w,cy=h*(.20+rnd()*.20),s=20+rnd()*34;for(let j=0;j<16;j++){const px=cx+(rnd()-.5)*s*4.2,py=cy-rnd()*s*.8*(1-Math.abs(px-cx)/(s*2.3)),r=s*(.35+rnd()*.5);
    for(const ox of[-w,0,w]){const g=x.createRadialGradient(px+ox,py,0,px+ox,py,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(px+ox-r,py-r,2*r,2*r)}}}
})})));

// 땅: 잔디 무늬 + 흙길
const PATH=`float pw(vec2 p){float r=length(p),a=atan(p.y,p.x);return 1.-smoothstep(1.25,1.95,abs(r-18.5-1.6*sin(a*3.)-.8*sin(a*7.+1.)));}`;
const pathAt=(x,z)=>{const r=Math.hypot(x,z),a=Math.atan2(z,x);return Math.abs(r-18.5-1.6*Math.sin(a*3)-.8*Math.sin(a*7+1))<2.1};
{
  const t=canvasTex(512,512,(y)=>{y.fillStyle='#6f9a48';y.fillRect(0,0,512,512);
    for(let i=0;i<15000;i++){const a=rnd()*512,b=rnd()*512,h=5+rnd()*11,s=rnd();y.strokeStyle=`hsl(${80+rnd()*18} ${34+rnd()*14}% ${29+s*24}% / .65)`;y.lineWidth=1+rnd();for(const ox of[0,-512])for(const oy of[0,512]){y.beginPath();y.moveTo(a+ox,b+oy);y.lineTo(a+ox+(rnd()-.5)*5,b+oy-h);y.stroke()}}},64);
  const m=new THREE.MeshLambertMaterial({map:t});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=vec2(position.x,-position.y);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vG;\n'+PATH+'float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}')
     .replace('#include <map_fragment>','#include <map_fragment>\nfloat big=ns(vG*.16)*.6+ns(vG*.5)*.4; diffuseColor.rgb*=.82+.36*big; float pz=clamp(pw(vG)+(ns(vG*3.)-.5)*.35*step(.02,pw(vG)),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.41,.25)*(.80+.30*ns(vG*5.)+.16*hs(floor(vG*22.))),smoothstep(.25,.8,pz));');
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
const HIT=[];                                               // 부딪히는 것들 {x,z,r}
// 나무
{
  const spots=[];
  for(const[x,z]of[[-9,-9],[11,7],[-12,9],[7,-24],[-24,-2],[24,-8]]){spots.push([x,z,.85+rnd()*.25]);HIT.push({x,z,r:1.35})}
  for(let i=0;i<26;i++){const a=i/26*6.283+rnd()*.15,r=37+rnd()*20;spots.push([Math.cos(a)*r,Math.sin(a)*r,.95+rnd()*.5])}
  const bark=canvasTex(128,256,(x,w,h)=>{x.fillStyle='#7b5a3e';x.fillRect(0,0,w,h);for(let i=0;i<520;i++){x.strokeStyle=`hsl(${22+rnd()*10} ${22+rnd()*14}% ${18+rnd()*30}% / .6)`;x.lineWidth=1+rnd()*3;const a=rnd()*w,b=rnd()*h;x.beginPath();x.moveTo(a,b);x.lineTo(a+(rnd()-.5)*8,b+10+rnd()*30);x.stroke()}});
  const T=new THREE.CylinderGeometry(.62,1.05,11,14,8),P=T.attributes.position;for(let i=0;i<P.count;i++){const y=(P.getY(i)+5.5)/11,a=Math.atan2(P.getZ(i),P.getX(i)),k=1+.55*Math.exp(-y*14)*(1+.4*Math.sin(a*5))+.05*Math.sin(a*3+y*9);P.setXYZ(i,P.getX(i)*k+.35*Math.sin(y*3),P.getY(i)+5.5,P.getZ(i)*k)}T.computeVertexNormals();
  const br=[[T]];for(const[a,l,y]of[[.6,4.6,8.6],[2.7,4.2,9.3],[4.6,4.8,8]]){const b=new THREE.CylinderGeometry(.14,.34,l,8);b.translate(0,l/2,0);b.rotateZ(-.85);b.rotateY(a);b.translate(.3,y,0);br.push([b])}
  const tm=merge(br);inst(tm,new THREE.MeshLambertMaterial({map:bark,vertexColors:true}),spots.length,(o,i)=>{const[x,z,s]=spots[i];o.position.set(x,0,z);o.rotation.y=i*2.1;o.scale.setScalar(s)});
  const leaf=canvasTex(256,256,(x,w)=>{for(let i=0;i<46;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*92;x.save();x.translate(w/2+Math.cos(a)*r,w/2+Math.sin(a)*r);x.rotate(rnd()*6.283);x.fillStyle=`hsl(${82+rnd()*24} ${40+rnd()*18}% ${30+rnd()*27}%)`;x.beginPath();x.moveTo(-17,0);x.quadraticCurveTo(0,-14,18,0);x.quadraticCurveTo(0,14,-17,0);x.fill();x.strokeStyle='rgba(30,60,10,.35)';x.beginPath();x.moveTo(-15,0);x.lineTo(15,0);x.stroke();x.restore()}});
  const L=[],C=[[0,13.4,0,4.3],[3.4,11.8,1,3.2],[-3.1,12.2,-1.6,3.3],[.8,11.6,-3.4,3],[-1.2,11.7,3.3,3.1],[.6,15.6,.4,3.1]];
  const p=[],n=[],u=[],c=[];for(const[cx,cy,cz,r]of C)for(let i=0;i<46;i++){
    const d=V(rnd()-.5,rnd()-.42,rnd()-.5).normalize(),q=V(cx,cy,cz).addScaledVector(d,r*(.72+rnd()*.32)),s=1.25+rnd()*.7,a=V(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),b=V(0,0,0).crossVectors(a,d).normalize();a.crossVectors(b,d);a.lerp(d,.35).normalize();
    const N=q.clone().sub(V(0,11.5,0)).normalize().lerp(d,.5).normalize(),sh=.62+.45*cl((q.y-9)/8);
    for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){p.push(q.x+(a.x*x+b.x*y)*s,q.y+(a.y*x+b.y*y)*s,q.z+(a.z*x+b.z*y)*s);n.push(N.x,N.y,N.z);u.push(x*.5+.5,y*.5+.5);c.push(sh,sh,sh)}}
  const G=new THREE.BufferGeometry();[['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]].forEach(([a,b,s])=>G.setAttribute(a,new THREE.Float32BufferAttribute(b,s)));
  inst(G,new THREE.MeshLambertMaterial({map:leaf,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true}),spots.length,(o,i,c)=>{const[x,z,s]=spots[i];o.position.set(x,0,z);o.rotation.y=i*2.1;o.scale.setScalar(s);c.setHSL(.24+rnd()*.05,.25,.80+rnd()*.12);return 1});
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
  const b=new THREE.Mesh(merge(L),new THREE.MeshLambertMaterial({vertexColors:true}));b.position.set(-3,0,-25);SC.add(b);for(const x of[-7,-4.5,-1.5,1])HIT.push({x,z:-25,r:1.7});
}
/* ========== 5. 바오 조립 ========== */
const DOG=new THREE.Group();SC.add(DOG);
const B={},furU={uSun:{value:SUN},uSunC:{value:new THREE.Color(1,.93,.81).multiplyScalar(1.02)},uSky:{value:new THREE.Color(.66,.685,.72)},uGnd:{value:new THREE.Color(.53,.515,.47)},uN:{value:28},uDens:{value:1.28},uBreath:{value:0},uTime:{value:0},uLenMul:{value:1},uJaw:{value:0},uTouch:{value:new THREE.Vector4()},
  uLagP:{value:BN.map(()=>V(0,0,0))},uLagL:{value:BN.map(()=>V(0,0,0))},uLagA:{value:BN.map(()=>V(0,0,0))}};
let furGeo,skel,LIDS=[],MOUTH;
function build(){
  const{P,T}=skinMesh(.05),nv=P.length;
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
  let F=P.map((p,i)=>furAt(p,[nor[3*i],nor[3*i+1],nor[3*i+2]],tags[i]));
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
  furGeo=new THREE.InstancedBufferGeometry();furGeo.setIndex(base.index);for(const k in base.attributes)furGeo.setAttribute(k,base.attributes[k]);
  furGeo.setAttribute('aFur',at(fu,4));furGeo.setAttribute('aComb',at(co,3));furGeo.setAttribute('aTip',at(ti,3));furGeo.setAttribute('aRoot',at(ro,3));
  furGeo.setAttribute('aLayer',new THREE.InstancedBufferAttribute(Float32Array.from({length:MAXL+1},(_,i)=>i),1));
  for(const n of BN){const b=new THREE.Bone(),d=BONES[n],q=d.p?BONES[d.p].a:[0,0,0];b.position.set(d.a[0]-q[0],d.a[1]-q[1],d.a[2]-q[2]);b.userData.p0=b.position.clone();B[n]=b;(d.p?B[d.p]:DOG).add(b)}
  DOG.updateMatrixWorld(true);skel=new THREE.Skeleton(BN.map(n=>B[n]));
  Object.assign(furU,{tS:{value:strandTex(512)},tC:{value:clumpTex(256,22)}});
  const M=new THREE.ShaderMaterial({uniforms:furU,vertexShader:furVert,fragmentShader:furFrag,defines:{NB},transparent:true,depthWrite:true});
  const fur=new THREE.SkinnedMesh(furGeo,M);fur.frustumCulled=false;fur.bind(skel,new THREE.Matrix4());DOG.add(fur);
  const sh=new THREE.SkinnedMesh(base,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));sh.castShadow=true;sh.frustumCulled=false;sh.bind(skel,new THREE.Matrix4());DOG.add(sh);
  setLayers(30);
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
  const pm=std('#2b2224',.7),pg=new THREE.SphereGeometry(1,18,12);for(const q of PADS)put(pg,pm,q.b,q.c).scale.set(...q.r);
}
function setLayers(n){furU.uN.value=n;furGeo.instanceCount=n+1;layers=n}
let layers=30;

/* ========== 6. 털 관성: 뼈마다 늦게 따라오는 용수철 ========== */
const LAG=BN.map(()=>({p:null,o:V(0,0,0),v:V(0,0,0),q:new THREE.Quaternion(),w:V(0,0,0)}));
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
const LEGS=[['L',0],['L',1],['R',0],['R',1]].map(([S,fr],i)=>{
  const s=S==='L'?1:-1,nm=fr?['arm'+S,'fore'+S,'hand'+S]:['thigh'+S,'shank'+S,'foot'+S],a=BONES[nm[0]].a,b=BONES[nm[1]].a,c=BONES[nm[2]].a;
  const d1=vsub(b,a),d2=vsub(c,b),n=V(0,0,0).crossVectors(d1,d2);n.addScaledVector(d1,-n.dot(d1)/d1.lengthSq()).normalize();
  const n2=n.clone().addScaledVector(d2,-n.dot(d2)/d2.lengthSq()).normalize(),C=[s*.255,0,fr?.58:-.78];
  return{i,s,fr,nm,l1:d1.length(),l2:d2.length(),sg:Math.sign(n.x),m1:basis(d1.normalize(),n).clone().transpose(),m2:basis(d2.normalize(),n2).clone().transpose(),
    C,off:vsub(c,C),p:V(C[0],0,C[2]),from:V(0,0,0),to:V(0,0,0),down:true,st:.5,step:0,sf:V(0,0,0),roll:0,ph:0};
});
//        걸음 순서(왼뒤, 왼앞, 오른뒤, 오른앞), 땅에 닿는 비율, 발 드는 높이
const GAIT=[{o:[0,.25,.5,.75],b:.62,h:.17},                 // 걷기: 네 발이 하나씩 차례로
            {o:[0,.5,.5,1],b:.46,h:.24},                    // 빠른 걸음: 대각선 두 발씩
            {o:[0,.62,.13,1.50],b:.29,h:.36}];              // 달리기: 뒷발 둘 -> 앞발 둘, 공중에 뜨는 순간
const D={x:0,z:0,y:0,vy:0,yaw:0,yr:0,v:0,acc:0,g:0,phase:0,air:false,crouch:0,land:0,sit:0,wantSit:false,bark:9,barks:0,jaw:0,pet:0,petV:0,shake:9,wag:.35,wagP:0,look:[0,0],lookTo:[0,0],lookAt:1.5,watch:null,blinkAt:1.6,blink:0,earAt:2.5,earT:9,earS:1,pant:0,happy:0,lean:0,tuck:0,busy:null,bt:0,pee:0,poo:0,ps:1,kick:0};
const gl=(a,b,g)=>a+(b-a)*g,damp=(r,dt)=>1-Math.exp(-r*dt),angd=a=>{a%=6.28319;return a>Math.PI?a-6.28319:a<-Math.PI?a+6.28319:a};
const m4=new THREE.Matrix4(),m5=new THREE.Matrix4(),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),qc=new THREE.Quaternion(),va=V(0,0,0),vb=V(0,0,0),vc=V(0,0,0),vd=V(0,0,0),ve=V(0,0,0),side=V(0,0,0),X1=V(1,0,0),Y1=V(0,1,0),Z1=V(0,0,1);
const neutral=(L,out,x=D.x,z=D.z,yaw=D.yaw)=>{
  const sx=L.C[0]*(1+(L.fr?0:.30)*D.sit),sz=L.C[2]+(L.fr?-.19:.33)*D.sit+(L.fr?-.06:.26)*D.poo-(L.fr?0:.15)*Math.min(1,D.v/1.6),c=Math.cos(yaw),s=Math.sin(yaw);
  return out.set(x+sx*c+sz*s,0,z-sx*s+sz*c)};
let onStep=()=>{};
function legsPlan(dt){
  const v=Math.abs(D.v),g=D.g,i=g<1?0:1,k=g-i,A=GAIT[i],Bg=GAIT[i+1],beta=gl(A.b,Bg.b,k),h=gl(A.h,Bg.h,k);
  const f=Math.max(1.25,beta*v/.66),mv=v>.14&&!D.air;
  if(mv)D.phase=(D.phase+f*dt)%1;
  for(const L of LEGS){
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
  vb.copy(L.off).applyQuaternion(qc).add(L.p);                // 발목 목표 위치
  side.set(Math.cos(D.yaw),0,-Math.sin(D.yaw));
  if(!L.fr&&D.pee>0&&L.s===D.ps){                             // 쉬: 엉덩이에서 다리 전체를 옆으로 벌리고 무릎을 접기
    const k=D.pee*D.pee*(3-2*D.pee),A=L.s*(1.22+.025*Math.sin(D.bt*8))*k;
    qa.setFromAxisAngle(Y1,D.yaw).multiply(qb.setFromAxisAngle(Z1,A));
    vc.set(0,-.60,-.30).applyQuaternion(qa).add(va);vb.lerp(vc,k);
    side.set(1,0,0).applyQuaternion(qa);qc.copy(qa).multiply(qb.setFromAxisAngle(X1,pit+.55*k));
  }
  vc.copy(vb).sub(va);const mx=(L.l1+L.l2)*.998,mn=Math.abs(L.l1-L.l2)+.05;let d=vc.length();if(d>mx||d<mn){d=cl(d,mn,mx);vc.setLength(d)}
  vc.multiplyScalar(1/d);side.multiplyScalar(L.sg);side.addScaledVector(vc,-side.dot(vc)).normalize();
  const ca=cl((L.l1*L.l1+d*d-L.l2*L.l2)/(2*L.l1*d),-1,1),sa=Math.sqrt(1-ca*ca);
  vd.crossVectors(vc,side).multiplyScalar(sa).addScaledVector(vc,ca);ve.copy(vc).multiplyScalar(d).addScaledVector(vd,-L.l1).normalize();
  b1.parent.getWorldQuaternion(qa).invert();qb.setFromRotationMatrix(basis(vd,side,m4).multiply(L.m1));b1.quaternion.copy(qa).multiply(qb);
  qa.copy(qb).invert();qb.setFromRotationMatrix(basis(ve,side,m4).multiply(L.m2));b2.quaternion.copy(qa).multiply(qb);
  b3.quaternion.copy(qb.invert()).multiply(qc);
}

/* ========== 8. 몸: 걷기·달리기·점프·앉기·짖기·쓰다듬기를 부드럽게 섞기 ========== */
const earV={L:[0,0],R:[0,0]};
function drive(inp,dt){                                     // inp:{x,z,m} 가고 싶은 방향과 세기(0~1)
  const m=inp.m;let want=0,turn=0;
  if(m>.06){
    const a=angd(Math.atan2(inp.x,inp.z)-D.yaw),w=m<.72?gl(1.3,3.0,(m-.06)/.66):gl(3.0,7.6,ss(.72,.97,m));
    want=w*(Math.abs(a)>1.9?.28:1-.45*ss(.5,1.9,Math.abs(a)));turn=cl(a*7,-1,1)*gl(5.2,3.4,cl(D.v/7.6));
    if(Math.abs(a)<.12)turn=a*8;D.wantSit=false}
  if(D.sit>.25||D.busy)want=0;
  const pv=D.v;D.v+=cl(want-D.v,-(m>.06?11:13)*dt,8.5*dt);D.acc+=((D.v-pv)/Math.max(dt,.001)-D.acc)*damp(9,dt);
  D.yr+=(turn-D.yr)*damp(13,dt);D.yaw+=D.yr*dt;
  D.g+=((D.v<3.1?0:D.v<5.2?ss(3.1,3.9,D.v):1+ss(5.2,6.3,D.v))-D.g)*damp(9,dt);
  D.x+=Math.sin(D.yaw)*D.v*dt;D.z+=Math.cos(D.yaw)*D.v*dt;
  const ox=D.x,oz=D.z,r=Math.hypot(D.x,D.z),lim=FIELD-1.5;if(r>lim){D.x*=lim/r;D.z*=lim/r}
  for(const h of HIT){const dx=D.x-h.x,dz=D.z-h.z,q=Math.hypot(dx,dz),k=h.r+.55;if(q<k){D.x=h.x+dx/q*k;D.z=h.z+dz/q*k}}
  const bump=Math.hypot(D.x-ox,D.z-oz);if(bump>1e-4&&!D.air)D.v=Math.max(0,D.v-bump/Math.max(dt,.001)*.35);   // 막히면 속도도 줄이기
  // 점프
  if(D.crouch>0){D.crouch-=dt;if(D.crouch<=0){D.crouch=0;D.air=true;D.vy=9.2;onStep(null,'jump')}}
  if(D.air){D.vy-=24*dt;D.y+=D.vy*dt;D.tuck+=((D.y>.25&&D.vy>-6?1:.15)-D.tuck)*damp(12,dt);if(D.y<=0&&D.vy<0){D.y=0;D.air=false;D.land=1;D.vy=0;D.tuck=0;for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}onStep(null,'land')}}
}
const jump=()=>{if(!D.air&&D.crouch<=0&&!D.busy){D.wantSit=false;D.crouch=.10;return true}},bark=()=>{if(D.bark>.75){D.bark=0;D.barks=0;return true}},sitDown=()=>{if(!D.air&&!D.busy)D.wantSit=!D.wantSit};
let onBark=()=>{},onPotty=()=>{};
const PEE=2.9,POO=3.3;
const potty=k=>{                                            // k: 'pee' 쉬, 'poo' 응가
  if(D.busy||D.air||D.crouch>0)return;D.busy=k;D.bt=0;D.wantSit=false;D.kick=0;D.stage=0;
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
  D.land*=1-damp(9,dt);D.sit+=((D.wantSit&&D.v<.6?1:0)-D.sit)*damp(6.5,dt);if(D.sit<.002)D.sit=0;
  D.pet+=((D.petV>0?1:0)-D.pet)*damp(5,dt);D.petV=Math.max(0,D.petV-dt);D.happy=Math.max(0,D.happy-dt);
  pottyStep(dt);legsPlan(dt);
  const v=D.v,cy=6.28319*D.phase,w0=cl(1-D.g)*cl(v/1),w1=cl(1-Math.abs(D.g-1)),w2=cl(D.g-1),S=D.sit,br=Math.sin(t*(2.5+v*.5)),idle=cl(1-v/1.2);
  // 상하 움직임과 척추
  let y=-.028*cl(v/2)-.062*w2+.018*w0*Math.cos(2*cy-3.9)-.045*w1*Math.cos(2*(cy-1.45))+.085*w2*Math.cos(cy-5.6);
  const fl=.27*w2*Math.cos(cy-5.9),pit=.12*w2*Math.cos(cy-3.9)+.02*w1*Math.sin(2*cy);
  if(D.crouch>0)y-=.22*Math.sin(Math.min(1,(.10-D.crouch)/.10)*1.57);y-=.17*D.land*Math.sin(D.land*3);
  const jp=D.air?cl(-D.vy*.045,-.34,.30):0;
  const p=B.pelvis,P0=p.userData.p0;p.position.copy(P0);const tr=D.poo*Math.sin(t*47)*.006*(D.bt>.6?1:0);p.position.y+=y-.78*S-.47*D.poo-.05*D.pee+tr;p.position.z+=.02*S+.05*D.poo;p.position.x-=D.ps*.09*D.pee;
  const acc=cl(-D.acc*.010,-.09,.13)*(1-w2*.5);
  D.lean+=(cl(-D.yr*v*.018,-.24,.24)-D.lean)*damp(8,dt);
  const px=pit-fl*.55-.66*S-.44*D.poo+jp+acc,wx=fl*.65+.10*S+.34*D.poo+(D.air?-.10+.22*D.tuck:0),cx=fl*.45+.02*S+.10*D.poo;
  p.rotation.set(px,.05*w0*Math.sin(cy)-D.yr*.035,.035*w0*Math.sin(cy)+D.lean+D.ps*.20*D.pee);
  B.waist.rotation.set(wx,D.yr*.045,-.02*w0*Math.sin(cy)-D.ps*.08*D.pee);B.chest.rotation.set(cx,D.yr*.05-.04*w0*Math.sin(cy),-.03*w0*Math.sin(cy)-D.ps*.09*D.pee);
  // 두리번거리기, 볼 곳 바라보기
  if(D.watch){const a=angd(Math.atan2(D.watch.x-D.x,D.watch.z-D.z)-D.yaw),q=Math.hypot(D.watch.x-D.x,D.watch.z-D.z);D.lookTo=[cl(a,-1.15,1.15),cl(Math.atan2(2-D.watch.y,q),-.5,.55)]}
  else if(t>D.lookAt){D.lookAt=t+1.6+Math.random()*2.6;D.lookTo=v>1||Math.random()<.4?[0,0]:[(Math.random()-.5)*1.5,(Math.random()-.5)*.4]}
  const f=damp(D.watch?8:4,dt);D.look[0]+=((v>1&&!D.watch?D.yr*.16:D.lookTo[0])-D.look[0])*f;D.look[1]+=((v>1&&!D.watch?0:D.lookTo[1])-D.look[1])*f;
  let ny=D.look[0]*.42,nx=-(px+wx+cx)*.55+.16*w2+.05*w1+D.look[1]*.35+.012*br*idle,hy=D.look[0]*.55,hx=-(px+wx+cx)*.42-.10*w2+D.look[1]*.6+.03*w0*Math.sin(2*cy)+.03*w1*Math.sin(2*cy+1),hz=-D.look[0]*.10-D.lean*.6;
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
  const tw=D.wag*.62*(1-.85*Math.max(D.poo,D.pee));B.tail1.rotation.set(.35*S+.55*D.poo+.15*D.pee-.30*w2+.05*Math.sin(t*1.7)-y*.8,0,tw*Math.sin(D.wagP)+.5*sh*Math.sin(D.shake*30-3));B.tail2.rotation.set(-.2*w2,0,tw*.8*Math.sin(D.wagP-.7));B.tail3.rotation.set(-.15*w2,0,tw*.8*Math.sin(D.wagP-1.4));
  furU.uBreath.value=(.013+.010*cl(D.pant))*br;
  // 입: 달리면 헥헥, 짖으면 크게
  D.pant+=((v>5?1:joy>.4?.65:0)-D.pant)*damp(v>5?.7:1.1,dt);let jw=Math.max(bk,cl(D.pant)*(.55+.18*Math.sin(t*17)));if(ball.held)jw=.72;D.jaw+=(jw-D.jaw)*damp(28,dt);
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
  DOG.position.set(D.x,D.y-.018,D.z);DOG.rotation.y=D.yaw;DOG.updateMatrixWorld(true);
  for(const L of LEGS)legIK(L);DOG.updateMatrixWorld(true);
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
  bark(n){const t=AC.currentTime+.01,k=n?1.07:1,o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain(),sh=AC.createWaveShaper(),cu=new Float32Array(257);for(let i=0;i<257;i++)cu[i]=Math.tanh((i/128-1)*3);sh.curve=cu;
    for(const[q,m]of[[o,1],[o2,1.505]]){q.type='sawtooth';q.frequency.setValueAtTime(430*k*m,t);q.frequency.exponentialRampToValueAtTime(860*k*m,t+.045);q.frequency.exponentialRampToValueAtTime(390*k*m,t+.17);q.connect(sh);q.start(t);q.stop(t+.22)}
    for(const[f,q,v]of[[950,3,1],[2100,4,.55],[3300,5,.22]]){const b=AC.createBiquadFilter(),w=AC.createGain();b.type='bandpass';b.frequency.setValueAtTime(f*.75,t);b.frequency.exponentialRampToValueAtTime(f*1.15,t+.05);b.frequency.exponentialRampToValueAtTime(f*.7,t+.17);b.Q.value=q;w.gain.value=v;sh.connect(b);b.connect(w);w.connect(g)}
    env(g,t,.012,.85,.17);g.connect(OUT);hiss(t,'bandpass',1500,1.2,.22,.006,.10)},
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
onBark=n=>sfx('bark',n);
onStep=(L,v)=>{if(v==='jump')sfx('jump');else if(v==='land'){sfx('land');puff(D.x,D.z,6,.9)}else{sfx('step',v,L.fr);if(v>4.6&&!L.fr)puff(L.p.x,L.p.z,1,.6)}};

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
  if(D.busy)return;
  if(ball.state!=='none'&&ball.state!=='rest')return;
  CAM.getWorldDirection(va);va.y=0;va.normalize();vb.set(D.x,0,D.z);let d=9+Math.random()*4;
  while(d>3&&Math.hypot(D.x+va.x*d,D.z+va.z*d)>FIELD-3)d-=.5;
  if(d<=3){va.set(-D.x,0,-D.z).normalize();d=11}
  ball.home.set(D.x,0,D.z);ball.m.position.set(D.x-va.x*1.6,3.2,D.z-va.z*1.6);const T=.95;ball.v.set(va.x*(d*.80)/T,20*T/2-2.6/T,va.z*(d*.80)/T);ball.state='fly';ball.held=false;ball.t=0;ball.m.visible=true;D.wantSit=false;sfx('throw');
}
function ballStep(dt){
  const p=ball.m.position;ball.t+=dt;
  if(ball.held){va.set(0,HC[1]+MY-.045,HC[2]+.46).sub(vb.set(...BONES.head.a));B.head.localToWorld(va);p.copy(va);return}
  if(ball.state==='fly'||ball.state==='rest'){
    ball.v.y-=20*dt;p.addScaledVector(ball.v,dt);
    if(p.y<.15){p.y=.15;if(ball.v.y<-1.2)sfx('bounce',-ball.v.y*.4);ball.v.y=ball.v.y<-1.2?-ball.v.y*.52:0;ball.v.x*=1-(ball.v.y?.18:1.6*dt);ball.v.z*=1-(ball.v.y?.18:1.6*dt)}
    const r=Math.hypot(p.x,p.z),l=FIELD-.6;if(r>l){const nx=p.x/r,nz=p.z/r,q=ball.v.x*nx+ball.v.z*nz;if(q>0){ball.v.x-=1.5*q*nx;ball.v.z-=1.5*q*nz}p.x=nx*l;p.z=nz*l}
    for(const h of HIT){const dx=p.x-h.x,dz=p.z-h.z,q=Math.hypot(dx,dz);if(q<h.r+.2){const nx=dx/q,nz=dz/q,w=ball.v.x*nx+ball.v.z*nz;if(w<0){ball.v.x-=1.6*w*nx;ball.v.z-=1.6*w*nz}p.x=h.x+nx*(h.r+.2);p.z=h.z+nz*(h.r+.2)}}
    ball.m.rotation.x+=ball.v.z*dt*4;ball.m.rotation.z-=ball.v.x*dt*4;
  }
}
function fetchAI(){                                         // 공 쫓기 -> 물기 -> 돌아오기 -> 내려놓기
  if(ball.state==='none'||ball.state==='rest')return null;
  const p=ball.m.position;
  if(!ball.held){
    if(ball.t>9){ball.state='rest';return null}
    if(ball.t<.22)return{x:0,z:0,m:0};
    const nx=D.x+Math.sin(D.yaw)*1.15,nz=D.z+Math.cos(D.yaw)*1.15,q=Math.hypot(p.x-nx,p.z-nz),d=Math.hypot(p.x-D.x,p.z-D.z);
    if(p.y<1.3&&(q<.55||d<.8)){ball.held=true;ball.state='back';sfx('grab');D.happy=2;return{x:0,z:0,m:0}}
    return{x:p.x+ball.v.x*.15-D.x,z:p.z+ball.v.z*.15-D.z,m:d>4?1:d>2?.68:.45};
  }
  const hx=ball.home.x-D.x,hz=ball.home.z-D.z,d=Math.hypot(hx,hz);
  if(d<.9){ball.held=false;ball.state='rest';ball.v.set(Math.sin(D.yaw)*1.2,1,Math.cos(D.yaw)*1.2);D.happy=4;D.wantSit=true;for(let i=0;i<3;i++)heart();return{x:0,z:0,m:0}}
  return{x:hx,z:hz,m:d>4?.98:.6};
}
const heart=()=>spawn('heart',D.x+Math.sin(D.yaw)*.9+rr(.5),D.y+2.7+rr(.2),D.z+Math.cos(D.yaw)*.9+rr(.5),0,.9,0,1.3,.42);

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
const JOY={x:0,y:0,id:null},KEY={},cam={yaw:.55,pit:.20,d:7,ty:1.35,free:0,mode:'title',dist:9,up:0,off:.45,x:0,z:0,zoom:1};
{
  const z=$('joy'),k=$('knob'),R_=()=>z.offsetWidth*.36;
  const mv=e=>{const b=z.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2,l=Math.hypot(dx,dy),r=R_(),q=Math.min(1,r/Math.max(l,1));JOY.x=dx*q/r;JOY.y=dy*q/r;k.style.transform=`translate(${dx*q}px,${dy*q}px)`;z.classList.toggle('run',Math.hypot(JOY.x,JOY.y)>.86)};
  z.addEventListener('pointerdown',e=>{e.preventDefault();audio();JOY.id=e.pointerId;z.setPointerCapture(e.pointerId);mv(e)});
  z.addEventListener('pointermove',e=>{if(e.pointerId===JOY.id)mv(e)});
  const up=e=>{if(e.pointerId!==JOY.id)return;JOY.id=null;JOY.x=JOY.y=0;k.style.transform='';z.classList.remove('run')};for(const n of['pointerup','pointercancel','lostpointercapture'])z.addEventListener(n,up);
}
const joyOff=()=>{JOY.id=null;JOY.x=JOY.y=0;$('knob').style.transform='';$('joy').classList.remove('run')};
const ACT={jump(){jump()},sit(){sitDown()},bark(){bark()},ball(){throwBall()},shake(){if(D.shake>1.7)D.shake=0},pee(){potty('pee')},poo(){potty('poo')}};
for(const b of document.querySelectorAll('[data-a]'))b.addEventListener('pointerdown',e=>{e.preventDefault();audio();ACT[b.dataset.a]();b.classList.add('on');setTimeout(()=>b.classList.remove('on'),130)});
for(const b of document.querySelectorAll('[data-a]'))b.addEventListener('click',e=>{if(e.detail===0)ACT[b.dataset.a]()});
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey)return;const k=e.code;KEY[k]=1;audio();if(state!=='play')return;if(k==='Escape'){pause(!paused);return}if(paused)return;if(k==='Space'){e.preventDefault();ACT.jump()}if(k==='KeyC')ACT.sit();if(k==='KeyF')ACT.bark();if(k==='KeyE')ACT.ball();if(k==='KeyR')ACT.shake();if(k==='KeyQ')ACT.pee();if(k==='KeyZ')ACT.poo();});
addEventListener('keyup',e=>{KEY[e.code]=0});addEventListener('blur',()=>{for(const k in KEY)KEY[k]=0});
const pts=new Map(),ray=new THREE.Raycaster(),sph=new THREE.Sphere(),nd=new THREE.Vector2();let pin=0,petStroke=0;
const PETB=[['head',.62,0,.16,.10],['chest',.52,0,0,.25],['waist',.46,0,0,.1],['pelvis',.52,0,-.02,-.1],['tail2',.30,0,.1,0]];
function touchDog(e){nd.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(nd,CAM);let best=null,bd=1e9;for(const[n,r,x,y,z]of PETB){sph.center.copy(B[n].localToWorld(va.set(x,y,z)));sph.radius=r;const h=ray.ray.intersectSphere(sph,vb);if(h){const d=h.distanceTo(CAM.position);if(d<bd){bd=d;best=h.clone()}}}return best}
cv.addEventListener('pointerdown',e=>{audio();cv.setPointerCapture(e.pointerId);const h=pts.size===0&&touchDog(e);if(!h&&pts.size===0)cleanPoo();pts.set(e.pointerId,{x:e.clientX,y:e.clientY,pet:!!h});if(h){petAt(h,.35);petStroke=0}pin=0});
cv.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;o.x=e.clientX;o.y=e.clientY;
  if(o.pet){const h=touchDog(e);if(h){petStroke+=Math.hypot(dx,dy);petAt(h,.9)}return}
  if(pts.size===1){cam.yaw-=dx*.0075;cam.pit=cl(cam.pit+dy*.005,-.06,1.05);cam.free=2.2}
  else{const[p,q]=[...pts.values()],d=Math.hypot(p.x-q.x,p.y-q.y);if(pin)cam.zoom=cl(cam.zoom*pin/d,.45,1.6);pin=d}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{pts.delete(e.pointerId);pin=0});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.zoom=cl(cam.zoom*(1+e.deltaY*.001),.45,1.6)},{passive:false});
let heartAt=0,touchW=0;const petAt=(h,s)=>{D.petV=Math.max(D.petV,s);furU.uTouch.value.set(h.x,h.y,h.z,0);touchW=1;if(petStroke>60&&T0>heartAt){heartAt=T0+.55;heart();sfx('pet')}};
document.addEventListener('contextmenu',e=>e.preventDefault());

/* ========== 13. 게임 진행 ========== */
let state='title',mode='free',score=0,left=60,count=0,best=store.get('best',0),T0=0,paused=false,lastSec=0;
const show=(id,v)=>{$(id).hidden=!v},say=(s,big)=>{const e=$('pop');e.textContent=s;e.className='';void e.offsetWidth;e.className=big?'big go':s.length>9?'long go':'go'};
function hud(){$('score').textContent=score;$('time').textContent=Math.max(0,Math.ceil(left));$('pill').classList.toggle('hurry',mode==='time'&&left<10&&state==='play')}
function start(m){
  audio();mode=m;state='play';paused=false;score=0;left=60;Object.assign(D,{x:0,z:0,y:0,vy:0,v:0,yaw:0,yr:0,wantSit:false,air:false,crouch:0,petV:0,happy:0});for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}
  pottyReset();ball.state='none';ball.held=false;ball.m.visible=false;cam.mode='follow';cam.free=0;cam.yaw=D.yaw+Math.PI;cam.pit=.26;cam.zoom=1;
  BONE.forEach((b,i)=>{b.on=b.g.visible=false;if(m==='time')placeBone(b,i<7)});count=m==='time'?3.2:0;lastSec=4;
  for(const i of['title','over','menu'])show(i,false);for(const i of['play','pill'])show(i,true);show('pill',m==='time');hud();if(m==='free')say('자유롭게 산책해요');
}
function finish(){hush();D.busy=null;peeOn=false;D.watch=cp;ball.state='none';ball.held=false;ball.m.visible=false;joyOff();state='over';sfx('end');const rec=score>best;if(rec){best=score;store.set('best',best)}D.wantSit=true;D.happy=6;cam.mode='face';cam.off=[.45,-.45,.9,-.9,1.4,-1.4].find(o=>clear(D.x,D.z,Math.sin(D.yaw+o),Math.cos(D.yaw+o),8)>=8)??.45;BONE.forEach(b=>{b.on=b.g.visible=false});
  $('overN').textContent=score;$('overB').textContent=rec&&score>0?'최고 기록이에요!':`최고 기록 ${best}개`;show('play',false);show('pill',false);setTimeout(()=>{if(state==='over')show('over',true)},700)}
function home(){pottyReset();joyOff();state='title';paused=false;cam.mode='title';cam.yaw=.55;cam.pit=.10;cam.zoom=1;camInit=true;Object.assign(D,{x:0,z:0,y:0,vy:0,v:0,yaw:0,yr:0,air:false,crouch:0,watch:null,wantSit:true});for(const L of LEGS){neutral(L,L.p);L.down=true;L.step=0}ball.state='none';ball.held=false;ball.m.visible=false;BONE.forEach(b=>{b.on=b.g.visible=false});for(const i of['over','menu','play','pill'])show(i,false);show('title',true);$('bestT').textContent=best?`최고 기록 ${best}개`:'60초 동안 몇 개나 모을까요?'}
function pause(v){if(state!=='play')return;paused=v;joyOff();if(v)hush();show('menu',v)}
$('bTime').onclick=$('again').onclick=()=>start('time');$('bFree').onclick=()=>start('free');$('toHome').onclick=$('toHome2').onclick=home;$('pauseB').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('mute').onclick=()=>{audio();setMute(!muted)};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(state==='play')pause(true);if(AC)AC.suspend()}else if(AC)AC.resume()});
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
  D.watch=D.busy&&D.bt>.5?cp:ball.state==='fly'?ball.m.position:near&&D.v<4?near.g.position:null;
}
function input(){
  let x=JOY.x,y=JOY.y,m=Math.hypot(x,y);const kx=(KEY.KeyD||KEY.ArrowRight?1:0)-(KEY.KeyA||KEY.ArrowLeft?1:0),ky=(KEY.KeyS||KEY.ArrowDown?1:0)-(KEY.KeyW||KEY.ArrowUp?1:0);
  if(kx||ky){const l=Math.hypot(kx,ky);x=kx/l;y=ky/l;m=KEY.ShiftLeft||KEY.ShiftRight?.6:1}
  if(state!=='play'||count>0)return{x:0,z:0,m:0};
  if(D.busy){if(m>.35)pottyStop();else return{x:0,z:0,m:0}}
  if(m<.10){const a=fetchAI();return a||{x:0,z:0,m:0}}
  const a=cam.yaw+Math.PI,s=Math.sin(a),c=Math.cos(a);return{x:-y*s-x*c,z:-y*c+x*s,m:Math.min(1,m),user:true};
}

/* ========== 14. 카메라: 뒤에서 부드럽게 ========== */
const cp=V(0,2,9),ct=V(0,1.3,0);let camInit=true;
// 나무 기둥이 바오를 가리면 카메라를 그 앞까지만 뒤로
const clear=(x,z,sx,sz,d)=>{let m=d;for(const h of HIT){if(h.r>1.5)continue;const dx=h.x-x,dz=h.z-z,t=dx*sx+dz*sz;if(t<=0)continue;const q=Math.abs(dx*sz-dz*sx),w=1.75;if(q<w){const e=t-Math.sqrt(w*w-q*q);if(e<m)m=e}}return m};
function camStep(dt,inp){
  cam.free=Math.max(0,cam.free-dt);const tall=CAM.aspect<.8;let d,ty,yaw,pit,fx=0;
  if(cam.mode==='title'){cam.yaw+=dt*.10*(pts.size?0:1);d=(tall?9.2:7.6);ty=tall?.95:1.3;yaw=cam.yaw;pit=Math.max(.02,cam.pit)}
  else if(cam.mode==='face'){cam.yaw+=angd(D.yaw+cam.off-cam.yaw)*damp(3.4,dt);d=tall?7.4:6.4;ty=tall?.9:1.2;yaw=cam.yaw;pit=.10}
  else{const f=ball.state==='fly'||ball.state==='back';if(cam.free<=0&&D.v>.6&&!f){const a=angd(D.yaw+Math.PI-cam.yaw);cam.yaw+=a*damp(Math.abs(a)>2.5?.35:1.25,dt)*cl(D.v/3)}
    if(cam.free<=0&&D.v>.6)cam.pit+=(.26-cam.pit)*damp(1,dt);d=(tall?11.2:9.4)+D.v*.18;ty=tall?1.25:1.5;yaw=cam.yaw;pit=cam.pit;fx=.35*Math.min(1,D.v/6)}
  d*=cam.zoom;const k=cam.mode==='follow'?9:4,px=D.x+Math.sin(D.yaw)*(.05+fx),pz=D.z+Math.cos(D.yaw)*(.05+fx);
  va.set(px,ty+D.y*.35,pz);if(camInit)ct.copy(va);ct.lerp(va,damp(k,dt));
  // 카메라가 울타리 밖으로 나가면 위에서 내려다보기
  const out=cl((Math.hypot(ct.x+Math.sin(yaw)*d*.96,ct.z+Math.cos(yaw)*d*.96)-FIELD+1)/4);cam.up+=((cam.mode==='follow'?out:0)-cam.up)*(camInit?1:damp(4,dt));pit=Math.max(pit,pit+(.86-pit)*cam.up);
  const c=Math.cos(pit),raw=clear(ct.x,ct.z,Math.sin(yaw),Math.cos(yaw),c*d)/c,dm=Math.max(4.2,raw);
  if(raw<d*.62&&cam.free<=0){const l=clear(ct.x,ct.z,Math.sin(yaw+.35),Math.cos(yaw+.35),c*d),r=clear(ct.x,ct.z,Math.sin(yaw-.35),Math.cos(yaw-.35),c*d);cam.yaw+=(l>=r?1:-1)*dt*1.5}  // 가리면 옆으로 비켜 서기
  cam.dist+=(Math.min(d,dm)-cam.dist)*(camInit?1:damp(dm<cam.dist?16:3,dt));d=cam.dist;vb.set(ct.x+Math.sin(yaw)*c*d,Math.max(.35,ct.y+Math.sin(pit)*d),ct.z+Math.cos(yaw)*c*d);
  if(camInit)cp.copy(vb);cp.lerp(vb,damp(cam.mode==='follow'?14:5,dt));camInit=false;CAM.position.copy(cp);CAM.lookAt(ct);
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
  if(paused)return;T0+=dt;const inp=input();
  if(state==='play'&&count<=0||D.v>.01||D.air||D.crouch>0)drive(inp,dt);
  touchW*=1-damp(5,dt);furU.uTouch.value.w=touchW;
  animate(T0,dt);ballStep(dt);gameStep(dt);fxStep(dt);pottyFx(dt);camStep(dt,inp);
  DL.target.position.set(D.x,.9,D.z);DL.position.copy(DL.target.position).addScaledVector(SUN,11);
  GR.uT.value=T0;GR.uC.value.set(ct.x*.75+cp.x*.25,ct.z*.75+cp.z*.25);GR.uDog.value.set(D.x,D.y,D.z);
  if(T0>birdAt){birdAt=T0+3+Math.random()*7;sfx('bird')}
}
function frame(now){
  requestAnimationFrame(frame);const ms=last?Math.min(now-last,250):16;last=now;
  step(Math.min(ms/1000,.05));R.render(SC,CAM);
  if((warm-=ms/1000)>0||paused)return;acc+=ms;cnt++;if(acc>900){tune(1000*cnt/acc);acc=cnt=0}
}
setTimeout(()=>{try{build();level(0);size();setMute(muted);home();cam.yaw=.55;D.sit=1;for(const L of LEGS)neutral(L,L.p);for(let i=0;i<40;i++)step(.016);for(const f of FX){f.s.material.map=fxT.dust}R.compile(SC,CAM);R.render(SC,CAM);$('load').classList.add('off');
  window.BAO={D,POOS,POOL,potty,LEGS,cam,JOY,ball,BONE,step,start,home,finish,ACT,KEY,throwBall,level,petAt,render:()=>R.render(SC,CAM),B,V,CAM,snapCam(){camInit=true;step(.001)},info:()=>({state,score,left,lv,tris:R.info.render.triangles,calls:R.info.render.calls,err:R.getContext().getError()}),set(o){if('left'in o)left=o.left;if('count'in o)count=o.count}};
  if(!window.MANUAL)requestAnimationFrame(frame)}catch(e){$('load').textContent='바오를 불러오지 못했어요. 새로고침해 주세요.';throw e}},30);
}
