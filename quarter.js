/* 3D-квартал Aldenur Yard. Единицы: метры, y вверх, улица на юге (+z).
   Слои: frame (каркас), wall (стены), win (окна, витрины, балконы) открываются снизу вверх плоскостями отсечения. */
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {EXRLoader} from 'three/addons/loaders/EXRLoader.js';
import {N8AOPass} from 'n8ao';
import {TEX} from './materials.js';
try{
const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,k)=>a+(b-a)*k,sm=k=>k*k*(3-2*k),rnd=s=>Math.abs(Math.sin(s*127.1+11.7)*43758.5453)%1,PI=Math.PI;
const cv=$('gl'),phone=Math.min(innerWidth,innerHeight)<600||innerWidth<860,R=new T.WebGLRenderer({canvas:cv,antialias:phone,powerPreference:'high-performance'});

/* Уровень графики. Браузеры на ноутбуках часто берут встроенную видеокарту, поэтому для неё сразу включаем лёгкий режим */
const GPU=(()=>{const g=R.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return String(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER))})(),LITE=!phone&&/Intel|Iris|UHD|Vega|Radeon.*(\d{3}M|Graphics)|SwiftShader|llvmpipe/i.test(GPU)&&!/Arc.*[AB]\d{3}/i.test(GPU);
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.toneMapping=T.ACESFilmicToneMapping;R.localClippingEnabled=true;
const S=new T.Scene,cam=new T.PerspectiveCamera(35,1,.5,900),UP=new T.Group,DOWN=new T.Group,RAMP=new T.Group,OUT=new T.Group;S.add(UP,DOWN,OUT,RAMP);S.fog=new T.Fog('#e3e8e0',150,520);

/* ---- Материалы ----
   Текстуры накладываются по реальным метрам с трёх сторон, поэтому не тянутся и не зависят от размера детали.
   tex: [имя из materials.js, сила рельефа, поправка к шероховатости, масштаб] */
const pWall=new T.Plane(new T.Vector3(0,-1,0),60),pWin=new T.Plane(new T.Vector3(0,-1,0),60),mats=[];
const LM=new T.LoadingManager,TL=new T.TextureLoader(LM),texC={},texN={},ANI=Math.min(phone?4:12,R.capabilities.getMaxAnisotropy());
const load=(f,srgb)=>{const t=TL.load('tex/'+f+'.webp');t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=ANI;if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
const VERT=['#include <common>\nvarying vec3 vQ;varying vec3 vR;',`#include <begin_vertex>
#ifdef USE_INSTANCING
vQ=(instanceMatrix*vec4(position,1.)).xyz;vR=mat3(instanceMatrix)*normal;
#else
vQ=position;vR=normal;
#endif`];
function mat(c,o={}){const {tex,layer,...p}=o,m=new T.MeshStandardMaterial({color:c,roughness:.8,...p});if(layer){m.clippingPlanes=[layer=='wall'?pWall:pWin];m.clipShadows=true}
 if(tex){const [name,bump=1,rf=1,sc=1]=tex,I=TEX[name];texC[name]??=load(name+'_c',1);texN[name]??=load(name+'_n');const U={uC:{value:texC[name]},uN:{value:texN[name]},uS:{value:new T.Vector2(I.s[0]*sc,I.s[1]*sc)},uG:{value:new T.Vector3(...I.g)},uK:{value:new T.Vector2(bump,rf)}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=s.vertexShader.replace('#include <common>',VERT[0]).replace('#include <begin_vertex>',VERT[1]);
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vQ;varying vec3 vR;uniform sampler2D uC;uniform sampler2D uN;uniform vec2 uS;uniform vec3 uG;uniform vec2 uK;vec3 triN;vec3 triT;vec3 triB;`)
   .replace('#include <map_fragment>',`{vec3 n=abs(normalize(vR));vec2 u;if(n.y>.6){u=vQ.xz;triT=vec3(1.,0.,0.);triB=vec3(0.,0.,1.);}else if(n.x>.6){u=vQ.zy;triT=vec3(0.,0.,1.);triB=vec3(0.,1.,0.);}else{u=vQ.xy;triT=vec3(1.,0.,0.);triB=vec3(0.,1.,0.);}
u/=uS;vec2 dx=dFdx(vQ.xz+vQ.yy)/uS,dy=dFdy(vQ.xz+vQ.yy)/uS;vec3 a=texture2D(uC,u).rgb*uG;float big=dot(texture2D(uC,u*.093+.37).rgb*uG,vec3(.333));diffuseColor.rgb*=a*mix(1.,big,.35);triN=texture2D(uN,u).rgb;}`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness*triN.b*1.6*uK.y,.05,1.);')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec2 q=(triN.rg*2.-1.)*uK.x;normal=normalize(normal+(viewMatrix*vec4(triT*q.x+triB*q.y,0.)).xyz);}`)};m.customProgramCacheKey=()=>'tri'}
 mats.push(m);return m}
const W1={layer:'wall'},W2={layer:'win'},wi=o=>({layer:'win',...o}),wa=o=>({layer:'wall',...o});
const M={conc:mat('#b3aea4',{tex:['concrete',1]}),slab:mat('#bdb8ad',{tex:['concrete',.8]}),core:mat('#a19c92',{tex:['concrete',1]}),
 sand:mat('#cfb48c',wa({tex:['brick',1.1]})),dark:mat('#5d483d',wa({tex:['brick',1.1]})),glaze:mat('#2c5a52',wa({tex:['tile',1,.8],roughness:.75,metalness:.08})),
 trim:mat('#dcd3c3',wa({tex:['plaster',.8]})),base:mat('#6f6a62',wa({tex:['stone',1]})),
 frame:mat('#2b2622',wi({roughness:.38,metalness:.55})),glass:mat('#4f6468',wi({roughness:.05,metalness:.95})),lit:mat('#4f6468',wi({roughness:.05,metalness:.9,emissive:'#ffae5c'})),lit2:mat('#4f6468',wi({roughness:.05,metalness:.9,emissive:'#ffd6a0'})),
 rail:mat('#a9c6c8',wi({transparent:true,opacity:.3,roughness:.04,metalness:.4})),bal:mat('#d8d0c2',wi({tex:['concrete',.6]})),
 shop:mat('#bcd3d6',wi({transparent:true,opacity:.16,roughness:.02,metalness:.5,depthWrite:false})),clear:mat('#cfe3e8',wi({transparent:true,opacity:.14,roughness:.02,metalness:.5,depthWrite:false})),
 inner:mat('#e9dfcb',wi({emissive:'#ffd29a',tex:['plaster',.6]})),floor:mat('#b48a5e',wi({tex:['parquet',1]})),goods:mat('#ffffff',wi({emissive:'#ffffff',roughness:.5})),hot:mat('#e9884a',wi({side:2,tex:['fabric',1]})),wood:mat('#a06e45',{tex:['deck',1.1]}),woodW:mat('#8c5f3b',wi({tex:['parquet',.8]})),
 pave:mat('#b5aea1',{tex:['stone',1]}),walk:mat('#a5a097',{tex:['stone',1,1,.7]}),asph:mat('#4b4c4d',{tex:['asphalt',1]}),grass:mat('#64803a',{tex:['grass',1]}),earth:mat('#7d6750',{tex:['asphalt',1]}),land:mat('#7d8a52',{tex:['grass',.7,1,2.6]}),line:mat('#e9e6dc',{tex:['asphalt',.6]}),yel:mat('#e2a63a',{tex:['plaster',.5]}),
 rub:mat('#b8704a',{tex:['asphalt',.5]}),court:mat('#3c6f78',{tex:['asphalt',.4]}),red:mat('#b8402c',{roughness:.45}),steel:mat('#a9adae',{roughness:.32,metalness:.9}),ink:mat('#26231f',{roughness:.45,metalness:.3}),trunk:mat('#5f4a39',{tex:['deck',2,1.2,.4]}),
 paint:mat('#ffffff',{roughness:.2,metalness:.45}),cglass:mat('#0f1719',{roughness:.04,metalness:.9}),tyre:mat('#17181a',{roughness:.9}),head:mat('#fff6df',{emissive:'#fff1cf',roughness:.1}),tail:mat('#7d1812',{emissive:'#ff2a18',roughness:.15}),skin:mat('#b98463',{roughness:.6}),cloth:mat('#ffffff',{tex:['fabric',.6]}),
 lamp:mat('#fff4dc',{emissive:'#ffc987'}),uwall:mat('#c4c1b8',{tex:['concrete',.8]}),ufl:mat('#8f918e',{tex:['concrete',.4,.55,1.6]}),ev:mat('#3b7d68',{tex:['asphalt',.3]}),
 city:mat('#c9bfae',{tex:['city',1]}),cityR:mat('#a39c90',{tex:['gravel',.6]}),
 memb:mat('#9a958b',{tex:['gravel',1]}),paver:mat('#b7b0a2',{tex:['stone',.8,1,.5]}),plast:mat('#cfc6b6',{tex:['plaster',1]}),unit:mat('#d5d7d5',{roughness:.45,metalness:.25}),pv:mat('#ffffff',{roughness:.16,metalness:.35}),frameR:mat('#34302c',{roughness:.5,metalness:.4}),railR:mat('#b9d4d6',{transparent:true,opacity:.22,roughness:.04,metalness:.4}),
 wallI:mat('#ece5d8',wi({tex:['plaster',.7]})),cut:mat('#1a2321',wi()),parq:mat('#ffffff',wi({tex:['parquet',1,.75]})),tile:mat('#ffffff',wi({tex:['marble',1]})),wtile:mat('#dfe3dd',wi({tex:['marble',1]})),doorF:mat('#d2c8b6',wi()),leafD:mat('#6e4d34',wi({tex:['parquet',.6]})),oak:mat('#a97c51',wi({tex:['parquet',.6]})),white:mat('#f1eee7',wi({roughness:.35})),fab:mat('#ffffff',wi({tex:['fabric',1]})),kit:mat('#2f4b44',wi({roughness:.42})),top:mat('#e9e6df',wi({tex:['marble',.3,.8,.7]})),hotI:mat('#f08a3c',wi({roughness:.4})),lampI:mat('#fff0d0',wi({emissive:'#ffc987'})),screen:mat('#22343a',wi({roughness:.1,emissive:'#4d8c9c'})),water:mat('#a9cdd2',wi({roughness:.03,metalness:.3})),mirror:mat('#d9e2e2',wi({roughness:.02,metalness:1})),railI:mat('#cfe6e8',wi({transparent:true,opacity:.24,roughness:.03})),inkI:mat('#26231f',wi({roughness:.45,metalness:.3})),steelI:mat('#a9adae',wi({roughness:.3,metalness:.9})),clothI:mat('#ffffff',wi({tex:['fabric',.6]})),
 blob:new T.MeshBasicMaterial({color:'#000',transparent:true,opacity:.38,depthWrite:false})};
/* солнечная панель: ячейки рисуются один раз */
{const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.fillStyle='#8f979c';g.fillRect(0,0,512,256);for(let p=0;p<4;p++){g.fillStyle='#0f1c33';g.fillRect(p*128+3,4,122,248);for(let i=0;i<6;i++)for(let j=0;j<12;j++){g.fillStyle=`hsl(${216+(i*7+j*3)%5},58%,${15+(i*5+j*11)%4}%)`;g.fillRect(p*128+5+i*20,6+j*20.4,18.6,19)}}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=ANI;M.pv.map=t}
/* листва: карточки с веточками, свет считается как для круглой кроны */
const LEAF=TL.load('tex/leaf.webp');LEAF.colorSpace=T.SRGBColorSpace;LEAF.anisotropy=4;
const leafMat=o=>{const m=mat('#ffffff',{map:LEAF,alphaTest:.45,side:2,roughness:.75,...o});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'))};m.customProgramCacheKey=()=>'leaf';return m};
M.leaf=leafMat();M.leafI=leafMat(W2);M.blade=mat('#ffffff',{side:2,roughness:.8});
for(const k of['clear','railR','railI','glass','shop','rail','line','blob','blade'])M[k].shadowOff=true;

/* ---- Геометрия: всё одинаковое рисуется инстансами ---- */
const BOX=new T.BoxGeometry(1,1,1),CYL=new T.CylinderGeometry(1,1,1,40),CONE=new T.ConeGeometry(1,1,8),BALL=new T.SphereGeometry(1,12,8);
function merge(list){const P=[],N=[],U=[];for(let [g,m] of list){g=g.index?g.toNonIndexed():g.clone();m&&g.applyMatrix4(m);P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);U.push(...g.attributes.uv.array)}const o=new T.BufferGeometry;o.setAttribute('position',new T.Float32BufferAttribute(P,3));o.setAttribute('normal',new T.Float32BufferAttribute(N,3));o.setAttribute('uv',new T.Float32BufferAttribute(U,2));return o}
const at=(x,y,z,a=1,b=1,c=1,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(a,b,c));
const winGeo=(w,h,mul)=>{const t=.09,d=.14,b=[[0,h/2-t/2,w,t],[0,-h/2+t/2,w,t],[-w/2+t/2,0,t,h],[w/2-t/2,0,t,h],...mul.map(x=>[x*w,0,t*.8,h])];return merge(b.map(([x,y,a,c])=>[BOX,at(x,y,0,a,c,d)]))};
const WIN=winGeo(2.4,1.95,[-.12]),DOOR=winGeo(2.4,2.5,[-.16,.18]);
/* крона единичного радиуса из карточек с листьями */
function crown(n,size){const P=[],N=[],U=[],v=new T.Vector3,o=new T.Object3D,L=[[0,0,0,.82],[.5,-.22,.2,.55],[-.5,-.15,.35,.56],[.1,-.25,-.55,.55],[-.15,.5,.1,.55],[.3,.3,.4,.45]];
 for(let i=0;i<n;i++){const [lx,ly,lz,r]=L[i%6],a=rnd(i*1.7)*6.283,h=rnd(i*2.9)*2-1,q=Math.sqrt(1-h*h),d=r*(.62+.38*rnd(i*4.1));v.set(q*Math.cos(a)*d+lx,h*d+ly,q*Math.sin(a)*d+lz);o.position.copy(v);o.rotation.set(rnd(i*5.3)*6.3,rnd(i*6.1)*6.3,rnd(i*7.7)*6.3);o.updateMatrix();const nn=v.clone().normalize();
  for(const [x,y] of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){const p=new T.Vector3(x*size,y*size,0).applyMatrix4(o.matrix);P.push(p.x,p.y,p.z);const m=nn.clone().multiplyScalar(1.1).add(p.multiplyScalar(.35));m.y+=.25;m.normalize();N.push(m.x,m.y,m.z);U.push(x*.5+.5,y*.5+.5)}}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));return g}
const CROWN=crown(phone?84:150,.34);
/* пучок травы */
const TUFT=(()=>{const P=[],N=[],U=[];for(let i=0;i<7;i++){const a=i*.9+rnd(i)*.5,r=.02+rnd(i*3)*.07,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.09+rnd(i*5)*.09,t=.05+rnd(i*7)*.05,c=Math.cos(a),s=Math.sin(a);P.push(x-s*.007,0,z+c*.007,x+s*.007,0,z-c*.007,x+c*t,h,z+s*t);for(let k=0;k<3;k++)N.push(c*.3,.95,s*.3),U.push(0,0)}const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));return g})();
const GR=['#d9e6c4','#ffffff','#c4d8b4','#f6f1cf','#ffeab8'];
const C1=['#d8452f','#f0b429','#3f8f5a','#2f6db5','#f4efe2','#8a4fa0','#ff7434'];
const bat=new Map,m4=new T.Matrix4,q=new T.Quaternion,eu=new T.Euler,V=new T.Vector3,W=new T.Vector3;
function put(G,mt,geo,x,y,z,a=1,b=1,c=1,ry=0,col=null,rx=0,rz=0){const k=G.id+mt.uuid+geo.uuid;let o=bat.get(k);if(!o)bat.set(k,o={G,mt,geo,l:[]});o.l.push([x,y,z,a,b,c,ry,col,rx,rz])}
const box=(G,mt,x,y,z,a,b,c,ry,col)=>put(G,mt,BOX,x,y,z,a,b,c,ry,col),cyl=(G,mt,x,y,z,r,h,col)=>put(G,mt,CYL,x,y,z,r,h,r,0,col);
function flush(){const c=new T.Color;for(const {G,mt,geo,l} of bat.values()){const im=new T.InstancedMesh(geo,mt,l.length);l.forEach((e,i)=>{im.setMatrixAt(i,m4.compose(V.set(e[0],e[1],e[2]),q.setFromEuler(eu.set(e[8],e[6],e[9],'YXZ')),W.set(e[3],e[4],e[5])));if(e[7])im.setColorAt(i,c.set(e[7]))});im.castShadow=!mt.shadowOff;im.receiveShadow=true;im.computeBoundingSphere();if(mt.transparent&&mt!==M.blob)im.renderOrder=2;G.add(im)}bat.clear()}

/* ---- Дома ----
   Шаг окон 4 м, колонны через 8 м на границах шагов. Поперёк: квартиры 6,2 м, коридор 2,9 м, квартиры.
   Лифты и лестницы (cores) занимают один шаг на стороне, противоположной квартирам из FLATS. */
const G0=4.8,FH=3.1;
/* front: главная сторона; shop: [сторона, первый шаг, число]; lob: сторона подъездов; cores: положение вдоль дома */
const HOUSES=[{c:[0,-25],w:64,d:16,f:14,m:M.sand,front:'s',lob:'s',bal:3,shop:[],cores:[-22,2,22]},{c:[-36,8],w:16,d:44,f:9,m:M.dark,front:'e',lob:'e',bal:4,shop:[['s',0,4],['e',0,4]],cores:[-8,12]},{c:[18,22],w:32,d:16,f:6,m:M.glaze,front:'s',lob:'n',bal:0,shop:[['s',0,8],['w',2,2],['e',0,2]],cores:[-2]}];
const topOf=h=>G0+(h.f-1)*FH,yb=f=>f?G0+(f-1)*FH:0;
/* рама дома: a вдоль фасада (вправо, если смотреть с улицы на главный фасад), b к главному фасаду */
const frameOf=H=>{const ry=H.front=='e'?PI/2:0,co=Math.cos(ry),si=Math.sin(ry),L=Math.max(H.w,H.d);return{ry,L,at:(a,b)=>[H.c[0]+a*co+b*si,H.c[1]-a*si+b*co],put:(G,mt,geo,a,y,b,sa,sy,sb,r=0,col=null,rx=0,rz=0)=>put(G,mt,geo,H.c[0]+a*co+b*si,y,H.c[1]-a*si+b*co,sa,sy,sb,ry+r,col,rx,rz)}};
const ROOFG=[],PULL=FLATS.map(F=>{const g=new T.Group,inn=new T.Group;g.add(inn);UP.add(g);return{F,g,inn,s:0}});
function house(H,hi){const F=H.f,top=topOf(H),fr=frameOf(H),L=fr.L,fp=(mt,...a)=>fr.put(UP,mt,BOX,...a),mine=PULL.filter(p=>p.F.h==hi);
 for(let f=0;f<=F;f++){fp(M.slab,0,yb(f)-.14,0,L-.2,.28,15.8);if(f==F)break;const h=f?FH:G0;
  for(let k=0;k<=L/8+.01;k++){const u=cl(-L/2+k*8,-L/2+.4,L/2-.4);for(const b of[-7.6,-1.3,1.3,7.6]){const p=b==7.6&&mine.find(p=>p.F.f-1==f&&k*8>p.F.b*4+.5&&k*8<p.F.b*4+p.F.w-.5);fr.put(p?p.g:UP,M.conc,BOX,u,yb(f)+h/2,b,.4,h,.4)}}
  if((L/8)%1)for(const b of[-7.6,-1.3,1.3,7.6])fp(M.conc,L/2-.4,yb(f)+h/2,b,.4,h,.4)}
 for(const a of H.cores){fp(M.core,a,top/2,-4.5,3.9,top,6);for(let f=0;f<F;f++)for(const x of[-.9,.9])fp(M.steel,a+x,yb(f)+1.15,-1.47,1.2,2.2,.08)}
 const C=H.c,sides={s:[C[0],C[1]+H.d/2,H.w,0],n:[C[0],C[1]-H.d/2,H.w,PI],e:[C[0]+H.w/2,C[1],H.d,PI/2],w:[C[0]-H.w/2,C[1],H.d,-PI/2]};
 for(const [k,[ox,oz,len,ry]] of Object.entries(sides)){const co=Math.cos(ry),si=Math.sin(ry),n=len/4;let GG=UP;
  const p=(mt,geo,x,y,z,a,b,c,col)=>put(GG,mt,geo,ox+x*co+z*si,y,oz-x*si+z*co,a,b,c,ry,col);
  for(let i=0;i<n;i++){const u=-len/2+2+i*4,sh=H.shop.find(s=>s[0]==k&&i>=s[1]&&i<s[1]+s[2]),lob=H.lob==k&&i%4==1&&!sh;
   if(sh){p(M.base,BOX,u-2,G0/2,-.1,.45,G0,.55);p(M.trim,BOX,u,G0-.45,0,4.05,.9,.5);p(M.shop,BOX,u,1.95,-.12,3.6,3.9,.06);
    const dr=i%4==2;for(const x of dr?[-1.8,-.7,.7,1.8]:[-1.8,0,1.8])p(M.frame,BOX,u+x,1.95,-.12,.09,3.9,.16);p(M.frame,BOX,u,2.75,-.12,3.6,.08,.16);p(M.frame,BOX,u,.12,-.12,3.6,.24,.18);if(dr)for(const x of[-.12,.12])p(M.steel,BOX,u+x,1.25,.02,.05,.9,.06)}
   else if(lob){p(M.base,BOX,u-1.65,G0/2,-.1,.75,G0,.5);p(M.base,BOX,u+1.65,G0/2,-.1,.75,G0,.5);p(M.base,BOX,u,G0-.9,-.1,2.6,1.8,.5);p(M.inner,BOX,u,1.5,-.5,2.6,3,.08);p(M.shop,BOX,u,1.5,-.12,2.55,3,.05);for(const x of[-1.25,0,1.25])p(M.frame,BOX,u+x,1.5,-.12,.1,3,.16);p(M.trim,BOX,u,3.25,1.1,3.7,.22,2.3);p(M.lamp,BOX,u,3.12,1.1,1.6,.05,.3)}
   else{p(M.base,BOX,u,G0/2,-.1,4,G0,.45);p(M.frame,BOX,u,3.1,.15,2,.8,.1);p(M.glass,BOX,u,3.1,.19,1.8,.6,.06)}
   /* жилые этажи: два полупростенка, подоконная часть, перемычка, окно. Фасад выдвижной квартиры уходит в её группу */
   for(let f=1;f<F;f++){const y=yb(f),b=H.bal&&i%H.bal==1&&n>4,own=k==H.front&&mine.find(p=>p.F.f-1==f&&i>=p.F.b&&i<p.F.b+p.F.w/4),q=rnd(hi*991+f*57+i*13+ry*7),g=own?M.clear:q<.3?M.lit:q<.48?M.lit2:M.glass;GG=own?own.g:UP;
    for(const e of[-1,1])p(H.m,BOX,u+e*1.6,y+FH/2,-.12,.8,FH,.46);
    if(b){p(H.m,BOX,u,y+FH-.25,-.12,2.42,.5,.46);p(g,BOX,u,y+1.3,-.22,2.3,2.4,.05);p(M.frame,DOOR,u,y+1.32,-.2,1,1,1);p(M.bal,BOX,u,y+.02,.72,3.5,.2,1.5);p(M.rail,BOX,u,y+.66,1.42,3.4,1,.04);for(const x of[-1.72,1.72]){p(M.rail,BOX,u+x,y+.66,.75,.04,1,1.35);p(M.frame,BOX,u+x,y+.66,1.42,.06,1.1,.06)}p(M.frame,BOX,u,y+1.2,1.42,3.5,.06,.08)}
    else{p(H.m,BOX,u,y+.4,-.12,2.42,.8,.46);p(H.m,BOX,u,y+FH-.17,-.12,2.42,.34,.46);p(g,BOX,u,y+1.78,-.22,2.3,1.85,.05);p(M.frame,WIN,u,y+1.785,-.2,1,1,1);p(M.trim,BOX,u,y+.79,.13,2.6,.08,.3)}GG=UP}}
  p(M.trim,BOX,0,G0-.02,.06,len+.3,.22,.34);p(H.m,BOX,0,top+.55,-.12,len+.1,1.1,.46);p(M.steel,BOX,0,top+1.14,-.12,len+.3,.08,.66)}
 roof(H,hi,fr,top)}

/* ---- Крыши: у каждой своё назначение, всё расставлено по зонам и не мешает проходу ---- */
const FAN=merge([[BOX,at(0,.55,0,2.2,1.1,1.2)],...[-.55,.55].flatMap(x=>[[new T.TorusGeometry(.42,.045,6,24),at(x,1.12,0,1,1,1,PI/2)],[CYL,at(x,1.12,0,.1,.06,.1)],...[0,1,2,3].map(i=>[BOX,at(x,1.12,0,.8,.02,.05,0,i*PI/4)])]),...[0,1,2,3,4,5].map(i=>[BOX,at(0,.25+i*.14,.61,2,.05,.03)])]);
function roof(H,hi,fr,top){const L=fr.L/2,y=top,b=(mt,a,h,z,sa,sh,sz,r,col)=>fr.put(UP,mt,BOX,a,y+h,z,sa,sh,sz,r,col),c=(mt,a,h,z,r,sh)=>fr.put(UP,mt,CYL,a,y+h,z,r,sh,r),free=(a,m)=>H.cores.every(k=>Math.abs(k-a)>1.95+m);
 b(M.memb,0,.03,0,fr.L-.8,.08,15.2);
 /* выход на крышу: лестница и машинное помещение над каждым ядром */
 for(const a of H.cores){b(M.plast,a,1.45,-4.5,3.9,2.9,6);b(M.steel,a,2.96,-4.5,4.3,.12,6.4);b(M.ink,a-.9,1.12,-1.48,1,2.1,.08);b(M.steel,a-.55,1.1,-1.42,.05,.3,.08);b(M.steel,a-.9,2.35,-1.05,1.5,.07,.95);b(M.lamp,a-.9,2.27,-1.4,.3,.1,.1);b(M.frameR,a+.9,1.7,-1.48,1.1,.6,.08);for(let i=0;i<4;i++)b(M.steel,a+.9,1.5+i*.14,-1.43,1,.04,.05);
  b(M.plast,a+.3,3.6,-5.6,2.2,1.2,2.4);b(M.steel,a+.3,4.23,-5.6,2.4,.08,2.6);for(const x of[-1.5,-1.1])b(M.steel,a+x,3.3,-7.42,.05,3.4,.05);for(let i=0;i<9;i++)b(M.steel,a-1.3,1.8+i*.35,-7.52,.4,.04,.04)}
 /* дорожка из плит и водосток */
 if(hi<2){const n=Math.floor((2*L-3)/.82);for(let i=0;i<n;i++)b(M.paver,-L+1.9+i*.82,.1,-.45,.76,.07,1.2)}
 for(let a=-L+4;a<L;a+=8)for(const z of[-6.9,6.9])if(z>0||free(a,.4)){c(M.steel,a,.09,z,.16,.05);c(M.ink,a,.12,z,.1,.04)}
 /* вентиляция: шахта над санузлами каждой секции */
 if(hi<2)for(let a=-L+6;a<L-2;a+=8)if(free(a,.9)){b(M.plast,a,.65,-2.6,1.1,1.2,.7);b(M.steel,a,1.32,-2.6,1.35,.08,.95);for(const x of[-.28,.28]){c(M.steel,a+x,1.55,-2.6,.11,.4);fr.put(UP,M.steel,CONE,a+x,y+1.82,-2.6,.2,.16,.2)}}
 if(hi==0){/* север: солнечные панели на юг, чиллеры сзади */
  for(let i=0;i<13;i++)for(const z of[2.1,4.6]){const a=-27.6+i*4.6;fr.put(UP,M.pv,BOX,a,y+.85,z,4.2,.06,1.9,0,null,.42);for(const x of[-1.7,0,1.7]){b(M.steel,a+x,.27,z+.75,.06,.44,.06);b(M.steel,a+x,.59,z-.75,.06,1.08,.06);b(M.steel,a+x,.1,z,.08,.06,1.7)}}
  for(const a of[-15,-11.6,8.6,12,15.4])b(M.steel,a,.12,-5.3,2.6,.12,.14),b(M.steel,a,.12,-4.9,2.6,.12,.14),fr.put(UP,M.unit,FAN,a,y+.18,-5.1,1,1,1);
  for(const [a,w] of[[-13.3,5],[12,8.4]]){b(M.steel,a,.95,-6.5,w,.5,.55);for(let i=0;i<w/2;i++)b(M.ink,a-w/2+.8+i*2,.4,-6.5,.08,.7,.45)}
  for(const [a,h] of[[29.6,6],[-29.6,4.6]]){c(M.steel,a,h/2,-5.6,.06,h);for(let i=0;i<4;i++)b(M.steel,a,h-.3-i*.4,-5.6,1.5-i*.25,.04,.04);b(M.ink,a,.12,-5.6,1,.2,1)}}
 if(hi==1){/* запад: баки, чиллеры и место для сушки и отдыха */
  for(const a of[-2.2,2.2]){c(M.unit,a,1.35,-5.1,1.15,2);fr.put(UP,M.steel,CONE,a,y+2.6,-5.1,1.2,.5,1.2);b(M.steel,a,.2,-5.1,2,.3,2);c(M.steel,a+1.25,.8,-5.1,.06,1.5)}
  for(const a of[-18.5,-15,17.8])b(M.steel,a,.12,-5.1,2.6,.12,.5),fr.put(UP,M.unit,FAN,a,y+.18,-5.1,1,1,1);
  for(let i=0;i<7;i++){const a=-18+i*4.6;fr.put(UP,M.pv,BOX,a,y+.85,5,4.2,.06,1.9,0,null,-.0+.42);for(const x of[-1.7,1.7]){b(M.steel,a+x,.27,5.75,.06,.44,.06);b(M.steel,a+x,.59,4.25,.06,1.08,.06)}}
  b(M.wood,17,.14,4,7,.12,5.4);for(const x of[14.9,17,19.1]){b(M.wood,x,.42,5,.7,.1,1.9);b(M.cloth,x,.52,5,.62,.1,1.8,0,'#e8e2d2');fr.put(UP,M.cloth,BOX,x,y+.72,5.75,.62,.08,.7,0,'#e8e2d2',-.7)}for(const a of[14.2,19.8])b(M.wood,a,.45,2.1,1.2,.6,.6),b(M.grass,a,.85,2.1,1.1,.35,.5)}
 if(hi==2){/* юг: сад для жителей */
  b(M.grass,-9.5,.16,0,11.6,.2,13.4);ROOFG.push([H.c[0]-9.5,y+.26,H.c[1],11.4,13.2],[H.c[0]+10.5,y+.26,H.c[1]-2.2,9.4,8.8]);b(M.grass,10.5,.16,-2.2,9.6,.2,9);for(let i=0;i<8;i++)b(M.paver,-14.2+i*1.35,.29,-.2,1.1,.06,1.1);b(M.wood,1.2,.14,2.3,8.6,.14,9.6);b(M.wood,10.6,.14,4.8,10,.14,4.4);
  for(const x of[-2.2,4.4])for(const z of[1.2,6.2])b(M.ink,x,1.5,z,.14,2.7,.14);for(const z of[1.2,6.2])b(M.ink,1.1,2.85,z,7,.16,.12);for(let i=0;i<14;i++)b(M.wood,-2.2+i*.51,2.98,3.7,.09,.14,5.8);
  b(M.wood,1.1,.95,3.7,3.2,.08,1);for(const x of[-.3,2.5])b(M.ink,x,.57,3.7,.08,.72,.8);for(const z of[2.75,4.65]){b(M.wood,1.1,.62,z,3,.08,.38);for(const x of[-.2,2.4])b(M.ink,x,.4,z,.08,.4,.32)}
  for(const a of[7.4,9.6,11.8]){b(M.wood,a,.42,4.9,.7,.1,1.9);b(M.cloth,a,.52,4.9,.62,.1,1.8,0,'#f4efe2');fr.put(UP,M.cloth,BOX,a,y+.74,4.15,.62,.08,.7,0,'#f4efe2',.7)}
  for(const [a,z] of[[-13,-4.6],[-10,3.8],[-6.4,-3.9],[8.4,-4.4],[12.8,-3.4]])fr.put(UP,M.trunk,CYL,a,y+.7,z,.06,1.1,.06),fr.put(UP,M.leaf,CROWN,a,y+1.8,z,.95,.95,.95,a,GR[Math.abs(a|0)%5]);
  for(let i=0;i<7;i++)b(M.wood,-3.3+i*1.5,.45,-1.9-.1,1.2,.55,.5),b(M.grass,-3.3+i*1.5,.85,-2,1.1,.3,.4);
  /* стеклянное ограждение сада */
  for(const z of[-7.2,7.2]){b(M.railR,0,1.6,z,30.6,.9,.04);b(M.steel,0,2.07,z,30.8,.05,.07)}for(const a of[-15.2,15.2]){b(M.railR,a,1.6,0,.04,.9,14.4);b(M.steel,a,2.07,0,.07,.05,14.4)}for(let i=0;i<=15;i++)for(const z of[-7.2,7.2])b(M.steel,-15.2+i*2.02,1.55,z,.05,1,.05);
  for(const a of[-15,-7,6.2,14.8])c(M.ink,a,.6,6.6,.05,1),c(M.lamp,a,1.15,6.6,.09,.14)}}

/* ---- Обставленные квартиры ---- */
const WALLH=2.72,TINT={room:'#b98d62',living:'#b98d62',bed:'#a87c55',kid:'#c9a477',hall:'#8d938f',bath:'#dfe5e3'};
function flat(P){const {F,g}=P,H=HOUSES[F.h],fr=frameOf(H),y0=yb(F.f-1),A=-fr.L/2+F.b*4,Z=8-6.55;/* план (x,y) -> рама дома */
 P.fr=fr;P.pt=(x,y,h=0,s=0)=>{const [X,Zz]=fr.at(A+x,Z+y+s);return[X,y0+h,Zz]};
 const b=(mt,x,h,y,sx,sh,sy,r=0,col=null,rx=0,rz=0)=>fr.put(g,mt,BOX,A+x,y0+h,Z+y,sx,sh,sy,r,col,rx,rz);
 b(M.slab,F.w/2,-.03,DEP/2+.05,F.w-.02,.22,DEP+.1);
 for(const R of F.r){const [x,y,w,d]=R.q;b(R.k=='bath'||R.k=='hall'?M.tile:M.parq,x+w/2,.1,y+d/2,w,.05,d,0,TINT[R.k])}
 /* стены: отрезки между проёмами, сверху тёмный срез, над дверью перемычка */
 const seg=(x1,y1,x2,y2,t,open=[])=>{const v=x1==x2,L=v?y2-y1:x2-x1;let p=0;const W=(a,z,h0,h1)=>{const m=(a+z)/2,l=z-a;if(l<.02)return;v?b(M.wallI,x1,(h0+h1)/2,y1+m,t,h1-h0,l):b(M.wallI,x1+m,(h0+h1)/2,y1,l,h1-h0,t)};
  for(const [o,w] of open){W(p,o,.1,WALLH);W(o,o+w,2.15,WALLH);for(const e of[o+.03,o+w-.03])v?b(M.doorF,x1,1.12,y1+e,t+.05,2.06,.06):b(M.doorF,x1+e,1.12,y1,.06,2.06,t+.05);v?b(M.doorF,x1,2.15,y1+o+w/2,t+.05,.06,w):b(M.doorF,x1+o+w/2,2.15,y1,w,.06,t+.05);p=o+w}
  W(p,L,.1,WALLH);v?b(M.cut,x1,WALLH+.015,(y1+y2)/2,t+.005,.03,L):b(M.cut,(x1+x2)/2,WALLH+.015,y1,L,.03,t+.005)};
 seg(.1,0,.1,DEP,.2);seg(F.w-.1,0,F.w-.1,DEP,.2);seg(0,.05,F.w,.05,.12,[[F.e,.9]]);b(M.leafD,F.e+.45,1.12,.05,.82,2,.05);b(M.steelI,F.e+.78,1.1,.12,.1,.03,.05);
 for(const [x,y1,y2,o] of F.v){seg(x,y1,x,y2,.12,o===undefined?[]:[[o-y1,.85]]);if(o!==undefined&&F.r.some(R=>R.k=='bath'&&R.q[0]==x))b(M.leafD,x-.1,1.12,o-.42,.04,2,.8)}
 for(const [x1,x2,y,...o] of F.o){seg(x1,y,x2,y,.12,o.map(q=>[q-x1,.85]));if(F.h||F.b!=14)o.forEach(q=>b(M.leafD,q+.05,1.12,y+.46,.04,2,.76))}
 b(M.cut,F.w/2,FH+.01,DEP+.12,F.w-.02,.03,.46);
 /* окна: шторы и радиаторы */
 for(let i=0;i<F.w/4;i++){const c=i*4+2,bal=H.bal&&(F.b+i)%H.bal==1;/* штукатурка на внутренней стороне фасада */for(const e of[-1,1])b(M.wallI,c+e*1.6,1.6,6.19,.8,3,.03);b(M.wallI,c,bal?2.84:2.93,6.19,2.42,bal?.5:.32,.03);if(!bal)b(M.wallI,c,.46,6.19,2.42,.72,.03);for(const e of[-1,1])for(let j=0;j<4;j++)b(M.clothI,c+e*(1.28+j*.085),1.42,6.08+(j%2)*.04,.075,2.5,.06,0,'#e9e2d3');b(M.steelI,c,2.68,6.1,3,.04,.04);if(!bal){b(M.white,c,.5,6.1,1.5,.5,.09);for(let j=0;j<9;j++)b(M.steelI,c-.66+j*.165,.5,6.05,.02,.46,.02)}}
 for(const R of F.r)if(R.k=='bath'){const [x,,w]=R.q,z=x+w;b(M.wtile,z-(z==F.w?.215:.075),1.15,1.2,.02,2.1,2.26);b(M.wtile,x+w/2,1.15,.125,w-.3,2.1,.02)}
 /* мебель */
 for(const [t,x,y,w,d,f=0,col] of F.i){const cx=x+w/2,cy=y+d/2,W=f%2?d:w,D=f%2?w:d,ry=[0,PI/2,PI,-PI/2][f],co=Math.cos(ry),si=Math.sin(ry);
  /* местные оси предмета: a вправо, e вперёд */
  const p=(mt,a,h,e,sa,sh,se,c=null,rx=0)=>fr.put(P.inn,mt,BOX,A+cx+a*co+e*si,y0+.125+h,Z+cy-a*si+e*co,sa,sh,se,ry,c,rx),q=(mt,geo,a,h,e,sa,sh,se,c=null)=>fr.put(P.inn,mt,geo,A+cx+a*co+e*si,y0+.125+h,Z+cy-a*si+e*co,sa,sh,se,ry,c),C=M.fab,o=M.oak;
  if(t=='bed'){p(M.clothI,0,.012,.15,W+.7>2.2?2.2:W+.5,.02,D*.7,'#d8cfbd');p(o,0,.18,0,W,.22,D);p(M.white,0,.39,.02,W-.08,.22,D-.1);p(C,0,.53,D*.14,W-.02,.1,D*.68,col);p(C,0,.6,-D*.13,W-.02,.05,.32,'#f3efe6');for(const a of W>1.2?[-W/4,W/4]:[0])p(M.white,a,.58,-D/2+.32,W>1.2?W*.42:W*.7,.14,.4);p(o,0,.55,-D/2+.04,W,1,.07);if(W>1.2){p(M.inkI,0,1.75,-D/2+.015,1.1,.62,.03);p(C,0,1.75,-D/2+.035,1.02,.54,.02,col)}}
  if(t=='night'){p(o,0,.24,0,W,.44,D);p(M.white,0,.3,D/2-.01,W-.06,.16,.02);q(M.inkI,CYL,0,.56,0,.03,.2,.03);q(M.lampI,CYL,0,.72,0,.11,.17,.11)}
  if(t=='ward'){p(o,0,1.1,0,W,2.2,D);const n=Math.round(W/.55);for(let i=0;i<n;i++){p(M.white,-W/2+W/n*(i+.5),1.12,D/2+.005,W/n-.02,2.08,.02);p(M.inkI,-W/2+W/n*(i+(i%2?.15:.85)),1.1,D/2+.025,.02,.3,.02)}}
  if(t=='desk'){p(o,0,.73,0,W,.04,D);for(const a of[-W/2+.04,W/2-.04])p(M.inkI,a,.36,0,.04,.72,D-.08);p(M.inkI,-.1,.76,.05,.34,.02,.24);p(M.inkI,-.1,.88,-.08,.34,.22,.02);q(M.lampI,CONE,W/2-.2,1.05,-.1,.1,.14,.1);p(M.inkI,W/2-.2,.88,-.1,.02,.28,.02);for(let i=0;i<3;i++)p(M.clothI,W/2-.22,.77+i*.03,.14,.2,.03,.14,C1[i])}
  if(t=='chair'){p(o,0,.45,0,W-.04,.05,D-.04);p(o,0,.75,-D/2+.05,W-.06,.36,.04);for(const a of[-1,1])for(const e of[-1,1])p(M.inkI,a*(W/2-.05),.22,e*(D/2-.05),.03,.44,.03)}
  if(t=='shelf'){p(o,0,1,-D/2+.015,W,2,.03);for(const a of[-W/2+.015,W/2-.015])p(o,a,1,0,.03,2,D);for(let i=0;i<6;i++){p(o,0,.03+i*.39,0,W,.03,D);if(i<5)for(let j=0;j<W/.075-2;j++)if(rnd(j*7+i*13+x)>.25)p(M.clothI,-W/2+.09+j*.075,.16+i*.39+rnd(j+i)*.02,-.02,.05,.2+rnd(j*3+i)*.09,D*.62,C1[(j*3+i*2)%7])}}
  if(t=='fridge'){p(M.white,0,.95,0,W,1.9,D);p(M.inkI,0,1.2,D/2,W,.015,.01);p(M.steelI,W/2-.07,1.45,D/2+.02,.025,.4,.03);p(M.steelI,W/2-.07,.9,D/2+.02,.025,.4,.03)}
  if(t=='kit'){p(M.kit,0,.43,0,W,.86,D-.02);p(M.top,0,.88,0,W,.04,D);const n=Math.round(W/.55);for(let i=0;i<n;i++)p(M.inkI,-W/2+W/n*(i+.5),.78,D/2+.005,.2,.02,.02);p(M.kit,0,1.75,-D/2+.17,W,.66,.33);for(let i=1;i<n;i++)p(M.inkI,-W/2+W/n*i,1.75,-D/2+.34,.012,.64,.01);p(M.lampI,0,1.405,-D/2+.2,W*.9,.015,.04);p(M.inkI,-W*.25,.905,0,.55,.01,.48);for(const a of[-.13,.13])for(const e of[-.11,.11])q(M.steelI,CYL,-W*.25+a,.913,e,.08,.005,.08);p(M.steelI,W*.24,.902,.02,.5,.012,.38);p(M.inkI,W*.24,.905,.02,.42,.012,.3);p(M.steelI,W*.24,1.02,-.2,.03,.24,.03);p(M.steelI,W*.24,1.13,-.12,.03,.03,.18)}
  if(t=='table'){p(o,0,.74,0,W,.045,D);for(const a of[-1,1])for(const e of[-1,1])p(M.inkI,a*(W/2-.07),.36,e*(D/2-.07),.05,.72,.05);q(M.white,CYL,0,.79,0,.13,.05,.13);for(let i=0;i<3;i++)q(M.hotI,BALL,Math.cos(i*2.1)*.05,.84,Math.sin(i*2.1)*.05,.045,.045,.045)}
  if(t=='sofa'||t=='arm'){const n=t=='sofa'?Math.round((W-.36)/.72):1;p(C,0,.21,0,W,.26,D,col);p(C,0,.56,-D/2+.11,W,.56,.22,col);for(const a of[-1,1])p(C,a*(W/2-.09),.42,0,.18,.42,D,col);for(let i=0;i<n;i++)p(C,-(W-.4)/2+(W-.4)/n*(i+.5),.41,.09,(W-.4)/n-.02,.16,D-.26,col);if(n>1){p(M.clothI,-W/2+.38,.62,-.08,.36,.34,.12,'#e8c36a',-.25);p(M.clothI,W/2-.38,.62,-.08,.36,.34,.12,'#efe9dc',-.25)}}
  if(t=='tv'){p(o,0,.24,0,W,.36,D);p(M.white,0,.24,D/2,W-.06,.28,.015);p(M.inkI,0,.45,0,.4,.03,.2);p(M.inkI,0,.88,0,W*.74,.74,.04);p(M.screen,0,.88,.022,W*.72,.7,.005)}
  if(t=='coffee'){p(M.clothI,0,.012,0,W+.9,.02,D+.8,'#cfc3ac');p(o,0,.36,0,W,.04,D);p(o,0,.15,0,W-.08,.03,D-.08);for(const a of[-1,1])for(const e of[-1,1])p(M.inkI,a*(W/2-.04),.18,e*(D/2-.04),.03,.35,.03);p(M.clothI,.08,.4,.1,.2,.03,.26,'#d8452f')}
  if(t=='plant'){q(M.white,CYL,0,.2,0,.18,.4,.18);q(M.leafI,CROWN,0,.95,0,.3,.42,.3,GR[1])}
  if(t=='shoe'){p(o,0,.24,0,W,.46,D);p(C,0,.5,0,W,.06,D,'#6d8f86')}
  if(t=='tub'){p(M.white,0,.28,0,W,.56,D);p(M.water,0,.565,0,W-.14,.01,D-.14);p(M.steelI,-W/2+.12,.72,0,.04,.3,.04);p(M.railI,W*.0-W*.25,1.25,D/2-.01,W*.5,1.4,.02)}
  if(t=='wc'){p(M.white,0,.62,-D/2+.09,W-.04,.72,.16);q(M.white,CYL,0,.2,.05,.15,.4,.2);q(M.white,CYL,0,.42,.07,.19,.05,.24)}
  if(t=='sink'){p(o,0,.42,0,W,.7,D);p(M.white,0,.82,0,W+.02,.1,D+.02);p(M.water,0,.872,.02,W*.6,.005,D*.55);p(M.steelI,0,.97,-D/2+.07,.03,.2,.03);p(M.inkI,0,1.55,-D/2+.02,W,.8,.02);p(M.mirror,0,1.55,-D/2+.034,W-.04,.76,.01)}
  if(t=='wash'){p(M.white,0,.42,0,W,.84,D);q(M.inkI,WASH,0,.42,D/2+.005,1,1,1);p(M.steelI,0,.77,D/2+.005,W-.08,.08,.01)}}
 /* в доме остаётся стена коридора и боковые стены: видно, откуда выехала квартира */
 const h=(mt,x,hh,y,sx,sh,sy)=>fr.put(UP,mt,BOX,A+x,y0+hh,Z+y,sx,sh,sy);h(M.slab,F.w/2,.02,DEP/2+.12,F.w,.05,DEP+.3);h(M.wallI,F.w/2,1.4,-.12,F.w,2.8,.08);h(M.leafD,F.e+.45,1.08,-.07,.9,2.1,.04);for(const x of[-.06,F.w+.06])h(M.wallI,x,1.4,DEP/2,.1,2.8,DEP);
}
const WASH=new T.TorusGeometry(.17,.03,8,24);
HOUSES.forEach(house);PULL.forEach(flat);

/* ---- Вывески ---- */
const signs=[];function sign(t,x,y,z,w,h,ry,bg,fg){const c=document.createElement('canvas');c.width=1024;c.height=1024*h/w;const m=new T.MeshStandardMaterial({clippingPlanes:[pWin],roughness:.6,emissive:'#fff'}),tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;const draw=()=>{const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';let s=c.height*.66;g.font=`400 ${s}px "Tenor Sans",sans-serif`;s*=Math.min(1,c.width*.9/g.measureText(t).width);g.font=`400 ${s}px "Tenor Sans",sans-serif`;g.fillText(t,512,c.height*.54);tx.needsUpdate=true};draw();signs.push([m,draw]);m.map=m.emissiveMap=tx;const o=new T.Mesh(BOX,m);o.scale.set(w,h,.16);o.position.set(x,y,z);o.rotation.y=ry;UP.add(o)}
sign('Bazar Market',10,4.33,30.34,9,.98,0,'#1c3d37','#f3efe7');sign('Örük Café',26,4.33,30.34,7,.98,0,'#e9884a','#fffaf0');sign('Pharmacy',-36,4.33,30.34,8,.98,0,'#f3efe7','#2c6b57');sign('Gym',-27.66,4.33,22,5,.98,PI/2,'#26231f','#f3efe7');sign('P',37,3.4,31.6,1.3,1.3,0,'#2459b3','#ffffff');
document.fonts&&document.fonts.load('400 40px "Tenor Sans"').then(()=>signs.forEach(s=>s[1]()));

/* ---- Интерьеры первых этажей ---- */
box(UP,M.floor,18,.08,26.4,31.4,.1,7);box(UP,M.inner,18,2.3,22.9,31.4,4.5,.1);box(UP,M.inner,18.05,2.3,26.4,.15,4.5,7);
for(let r=0;r<3;r++){const z=24.2+r*1.7;for(let s=0;s<3;s++){const x=5+s*4.4;box(UP,M.bal,x,1,z,3.5,1.9,.35);for(let i=0;i<11;i++)for(let y=0;y<4;y++)box(UP,M.goods,x-1.55+i*.31,.42+y*.47,z+.24,.25,.32,.16,0,C1[(i*3+y*5+s+r)%7])}}
box(UP,M.woodW,27,.65,24.6,8,1.2,.9);for(let i=0;i<5;i++)box(UP,M.lamp,24+i*1.6,2.7,24.8,.3,.36,.3);for(let i=0;i<4;i++){cyl(UP,M.woodW,21+i*3.6,.8,27.9,.5,.06);cyl(UP,M.frame,21+i*3.6,.42,27.9,.05,.8)}
box(UP,M.floor,-36,.08,24.5,15.4,.1,10.6);box(UP,M.inner,-36,2.3,19.2,15.4,4.5,.1);for(let i=0;i<3;i++)for(let y=0;y<4;y++)for(let j=0;j<8;j++)box(UP,M.goods,-42+i*3.2+j*.34,.6+y*.6,19.6,.26,.36,.3,0,['#fff','#2f8f6d','#bfe0d2','#5aa8c9'][(j+y+i)%4]);
box(UP,M.woodW,-36,.6,22,6,1.1,.8);box(UP,M.inner,-32.2,2.3,24.6,.1,4.5,10.6);for(let i=0;i<4;i++){box(UP,M.frame,-29.8,.35,16.5+i*3.6,1.7,.3,.8);box(UP,M.frame,-30.6,1,16.5+i*3.6,.1,1.3,.8)}

/* ---- Участок: плита с вырезом под рампу ---- */
{const s=new T.Shape;s.moveTo(-45,-35);s.lineTo(45,-35);s.lineTo(45,35);s.lineTo(-45,35);const h=new T.Path;h.moveTo(37,-8);h.lineTo(37,16);h.lineTo(44,16);h.lineTo(44,-8);s.holes.push(h);const g=new T.ExtrudeGeometry(s,{depth:.8,bevelEnabled:false});g.rotateX(-PI/2);g.translate(0,-.8,0);const m=new T.Mesh(g,M.pave);m.receiveShadow=m.castShadow=true;UP.add(m)}
box(UP,M.asph,40.5,.02,21.5,7,.08,27);box(UP,M.asph,31,.02,-2,12,.08,30);box(UP,M.asph,40.5,.02,9,7,.06,2);
box(UP,M.uwall,36.8,.5,-4.2,.3,1,24.4);box(UP,M.uwall,44.2,.5,-4.2,.3,1,24.4);box(UP,M.uwall,40.5,.5,-16.2,7.6,1,.3);
/* гостевые места */
const GUEST=10;for(let i=0;i<=GUEST;i++)box(UP,M.line,27.5,.075,-15.6+i*2.6,5,.02,.12);
for(let z=-16;z<14;z+=4)box(UP,M.line,33.6,.075,z,.12,.02,1.8);
/* газоны и дорожки */
let gn=0;const tufts=(x,y,z,w,d,k=1)=>{for(let i=0;i<w*d*(phone?3:11)*k;i++){gn++;put(UP,M.blade,TUFT,x+(rnd(gn*1.3)-.5)*w,y,z+(rnd(gn*2.7)-.5)*d,1.1,.8+rnd(gn)*.7,1.1,rnd(gn*3.1)*6,['#6f8f3c','#83a048','#5b7a33','#98a552'][gn%4])}};
const lawn=(x,z,w,d)=>{box(UP,M.grass,x,.1,z,w,.2,d);box(UP,M.slab,x,.06,z,w+.24,.15,d+.24);tufts(x,.2,z,w-.1,d-.1)};
lawn(-17,-9,15,9);lawn(4,-9,20,9);lawn(-8,31.5,8,5);lawn(-20,31.5,8,5);lawn(-22.5,21,6,12);lawn(-6,20,8,12);lawn(20,-8.5,5,10);
/* детская площадка */
cyl(UP,M.rub,-17,.04,5,7.2,.14);cyl(UP,M.yel,-17,.05,5,3,.14);
{const x=-19.5,z=3;for(const a of[-.8,.8])for(const b of[-.8,.8])box(UP,M.ink,x+a,1.5,z+b,.12,3,.12);box(UP,M.wood,x,1.5,z,1.8,.12,1.8);put(UP,M.red,CONE,x,3.6,z,1.6,1.2,1.6,PI/8);put(UP,M.yel,BOX,x+2.35,.86,z,3.2,.08,.9,0,null,0,-.5);for(const b of[-.45,.45])put(UP,M.red,BOX,x+2.35,1,z+b,3.2,.35,.06,0,null,0,-.5);for(let i=0;i<5;i++)box(UP,M.wood,x-1.1-.12*i,1.35-i*.28,z,.3,.06,1)}
{const x=-13.5,z=8;for(const a of[-2.3,2.3])for(const b of[-.7,.7])put(UP,M.ink,BOX,x+a,1.3,z+b*.5,.1,2.7,.1,0,null,-b*.36);box(UP,M.ink,x,2.6,z,4.8,.1,.1);for(const a of[-1.1,1.1]){for(const c of[-.3,.3])box(UP,M.steel,x+a+c,1.6,z,.03,2,.03);box(UP,M.red,x+a,.6,z,.7,.07,.3)}}
box(UP,M.wood,-13,.2,1.6,3.4,.4,3.4);box(UP,M.yel,-13,.36,1.6,3,.12,3);
/* спортплощадка */
box(UP,M.court,6,.05,4,15,.12,9);for(const [x,z,a,b] of[[6,8.2,14.2,.1],[6,-.2,14.2,.1],[-1.1,4,.1,8.5],[13.1,4,.1,8.5],[6,4,.1,8.5]])box(UP,M.line,x,.12,z,a,.02,b);
for(const s of[-1,1]){const x=6+s*7.4;box(UP,M.steel,x,1.9,4,.14,3.8,.14);box(UP,M.line,x-s*.5,3.3,4,.08,1.1,1.8);const h=new T.Mesh(new T.TorusGeometry(.26,.03,6,18),M.red);h.rotation.x=PI/2;h.position.set(x-s*.85,3,4);UP.add(h)}
/* скамейки, фонари, терраса кафе */
const bench=(x,z,r=0)=>{box(UP,M.wood,x,.5,z,2.2,.1,.55,r);const s=Math.sin(r),c=Math.cos(r);box(UP,M.wood,x-s*.28,.85,z-c*.28,2.2,.4,.07,r);for(const a of[-.8,.8])box(UP,M.ink,x+a*c,.24,z-a*s,.09,.48,.5,r)};
[[-24,-3.4],[-17,-3.4],[-4,-3.4],[4,-3.4],[12,-3.4]].forEach(b=>bench(...b));bench(-25.5,6,PI/2);bench(-14,17,PI/2);bench(-14,23,PI/2);bench(-1,18,-PI/2);
const lampp=(G,x,z)=>{cyl(G,M.ink,x,2,z,.06,4);cyl(G,M.lamp,x,4.05,z,.24,.32);cyl(G,M.ink,x,4.26,z,.3,.08)};
[[-26,-3],[-10,-3],[9,-3],[-25.5,13],[-9,12],[-2.5,12],[-14,28],[17,-3],[17,10]].forEach(l=>lampp(UP,...l));
for(let i=0;i<5;i++){const x=20+i*3.1,z=32.6+(i%2)*.9;cyl(UP,M.wood,x,.78,z,.5,.06);cyl(UP,M.ink,x,.4,z,.05,.78);cyl(UP,M.ink,x+.02,1.6,z,.035,2.4);put(UP,M.hot,CONE,x,2.7,z,1.75,.6,1.75);for(const a of[0,PI]){const cx=x+Math.cos(a)*.95;box(UP,M.wood,cx,.46,z,.45,.06,.45);box(UP,M.wood,cx+Math.cos(a)*.22,.75,z,.05,.55,.45);box(UP,M.ink,cx,.22,z,.36,.44,.36)}}
for(const g of ROOFG)tufts(...g,.7);for(let i=0;i<9;i++)box(UP,M.wood,18.8+i*1.85,.35,34.6,1.5,.6,.5),box(UP,M.grass,18.8+i*1.85,.75,34.6,1.4,.3,.42);
/* велопарковка и тележки маркета */
for(let i=0;i<6;i++)box(UP,M.steel,4+i*.8,.45,32.6,.05,.9,1);

/* ---- Деревья, люди ---- */
const limb=(a,b,r0,r1)=>{const A=new T.Vector3(...a),d=new T.Vector3(...b).sub(A),l=d.length(),g=new T.CylinderGeometry(r1,r0,l,9),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return[g,new T.Matrix4().compose(A.addScaledVector(d,l/2),q,new T.Vector3(1,1,1))]},TRUNK=merge([limb([0,0,0],[.05,1.5,.03],.17,.12),limb([.05,1.5,.03],[0,3.3,0],.12,.06),limb([.04,1.7,.02],[.75,3.4,.3],.07,.03),limb([.03,1.9,.02],[-.65,3.5,.4],.07,.03),limb([.02,2.1,0],[.1,3.6,-.75],.06,.03)]);let tn=0;const tree=(G,x,z,s=1)=>{tn++;const k=s*(.85+rnd(tn)*.4);put(G,M.trunk,TRUNK,x,0,z,k,k,k,rnd(tn)*6);put(G,M.leaf,CROWN,x,4.05*k,z,1.75*k,1.85*k,1.75*k,rnd(tn*3)*6,GR[tn%5])};
[[-22,-11],[-18,-7],[-13,-11],[-4,-10],[2,-7],[7,-11],[12,-8],[20,-11],[20,-6],[-21,14.5],[-21,28.3],[-7,16.5],[-5,23],[-8,31.5],[-20,31.5],[-9,-7],[-25,-8]].forEach(t=>tree(UP,...t));
for(let x=-150;x<=150;x+=11)if(Math.abs(x-40.5)>7&&Math.abs(x+14)>4){if(x<-46||x>46||(x>-26&&x<-2))tree(OUT,x,39.6,1.05);if(x<-52||x>40)tree(OUT,x+4,56.2,1.15)}
const cap=(r,l,x,y,z,sx=1,sy=1,sz=1,rz=0,rx=0)=>[new T.CapsuleGeometry(r,l,3,7),at(x,y,z,sx,sy,sz,rx,0,rz)];
const P_LEG=merge([cap(.075,.62,-.095,.44,.05,1,1,1.05,0,-.1),cap(.075,.62,.095,.44,-.06,1,1,1.05,0,.12)]),P_SHOE=merge([[BALL,at(-.095,.05,.14,.06,.05,.13)],[BALL,at(.095,.05,-.05,.06,.05,.13)]]),P_TOP=merge([cap(.17,.3,0,1.12,0,1.08,1,.68),cap(.052,.44,-.235,1.12,-.04,1,1,1,-.1,.18),cap(.052,.44,.235,1.12,.05,1,1,1,.1,-.2)]),P_SKIN=merge([[BALL,at(0,1.62,.01,.098,.125,.11)],cap(.05,.08,0,1.47,0),[BALL,at(-.262,.86,-.1,.04,.06,.045)],[BALL,at(.262,.86,.12,.04,.06,.045)]]),P_HAIR=merge([[new T.SphereGeometry(1,10,6,0,6.2832,0,1.75),at(0,1.645,-.012,.108,.125,.122,-.28)]]);
let pn=0;const man=(G,x,z,y=0,k=1)=>{pn++;const r=pn*2.4;put(G,M.cloth,P_LEG,x,y,z,k,k,k,r,['#2b3038','#5a5146','#3c4a5c','#24211f'][pn%4]);put(G,M.ink,P_SHOE,x,y,z,k,k,k,r);put(G,M.cloth,P_TOP,x,y,z,k,k,k,r,['#c9bfae','#3f5a57','#9b5a3e','#e7e1d4','#2d3a48','#8a8f7a','#b98a5a'][pn%7]);put(G,M.skin,P_SKIN,x,y,z,k,k,k,r);put(G,M.trunk,P_HAIR,x,y,z,k,k,k,r)};
[[-15,6.5,0,.65],[-17,8,0,.6],[-20.5,7,0,.62],[-12,4,0,.6],[-22,4,0,1],[-10.5,14,0,1],[-11.6,14.4,0,1],[3,5,0,1],[8,2.6,0,1],[9.5,6,0,1],[-12,29,0,1],[-13,36.6,0,1],[8,33,0,1],[13,32.4,0,1],[22,31.6,0,1],[31.2,33.4,0,1],[-34,32.6,0,1],[-26,20,0,1],[-3,-4.6,0,1],[15,-13.5,0,1],[-1,36.8,0,1],[0,37.4,0,1]].forEach(p=>man(UP,...p));

/* ---- Машины ---- */
const prof=(pts,d,b)=>{const s=new T.Shape(pts.map(p=>new T.Vector2(...p))),g=new T.ExtrudeGeometry(s,{depth:d-b*2,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:1,steps:1});g.translate(0,0,-d/2+b);return g};
const sp=(pts,n)=>new T.SplineCurve(pts.map(p=>new T.Vector2(...p))).getPoints(n).map(p=>[p.x,p.y]),arch=x=>Array.from({length:11},(_,i)=>{const a=PI-i*PI/10;return[x+Math.cos(a)*.4,.3+Math.sin(a)*.4]});
const CAR=prof([[-2.2,.36],...arch(-1.33),...arch(1.36),[2.16,.34],...sp([[2.25,.5],[2.2,.72],[1.75,.88],[.95,.98]],10),...sp([[.9,.985],[-.4,1],[-1.7,1.03]],6),...sp([[-1.75,1.03],[-2.18,.98],[-2.27,.75],[-2.22,.42]],8)],1.84,.11),CAB=prof([...sp([[1.02,.94],[.45,1.3],[.02,1.42]],8),...sp([[-.02,1.425],[-.6,1.455],[-1.05,1.41]],6),...sp([[-1.1,1.4],[-1.55,1.22],[-1.88,.98]],7)],1.58,.12),ROOF=prof([...sp([[.06,1.42],[-.5,1.485],[-1.08,1.42]],8),[-1.05,1.38],[.02,1.38]],1.36,.05);
const WHEEL=merge([-1.33,1.36].flatMap(x=>[-.82,.82].map(z=>[new T.TorusGeometry(.25,.092,6,16),at(x,.342,z,1,1,1.25)]))),HUB=merge([-1.33,1.36].flatMap(x=>[-.88,.88].flatMap(z=>[[new T.CylinderGeometry(.19,.19,.03,12),at(x,.342,z*.985,1,1,1,PI/2)],...[0,1,2].map(i=>[BOX,at(x,.342,z*1.015,.42,.045,.03,0,0,i*PI/3)])])));
const LH=merge([-.62,.62].map(z=>[BOX,at(2.2,.72,z,.08,.14,.38)])),LT=merge([-.62,.62].map(z=>[BOX,at(-2.23,.82,z,.08,.14,.36)]));
const PC=['#f2f2ee','#22282c','#8d979b','#b3261e','#27507c','#d9d4c6','#4d6a5f','#c9cdd0'];let cn=0;
const car=(G,x,y,z,r)=>{const c=PC[Math.floor(rnd(++cn*7)*8)];for(const [m,g,k] of[[M.paint,CAR,c],[M.cglass,CAB],[M.paint,ROOF,c],[M.tyre,WHEEL],[M.steel,HUB],[M.head,LH],[M.tail,LT]])put(G,m,g,x,y,z,1,1,1,r,k);box(G,M.blob,x,y+.025,z,4.5,.01,1.95,r)};
for(let i=0;i<GUEST;i++)if(i%4!=2)car(UP,27.4,.07,-14.3+i*2.6,PI*(i%3==0));
[-80,-62,-52,-22,62,76,98].forEach(x=>car(OUT,x,.03,42.5,PI));[-95,-40,8,70].forEach(x=>car(OUT,x,.03,53.6,0));

/* ---- Подземный уровень ---- */
const UY=-4.4;box(DOWN,M.ufl,0,UY-.3,0,89,.6,69);for(const [x,z,w,d] of[[0,-34.6,90,.6],[0,34.6,90,.6],[-44.7,0,.6,70],[44.7,0,.6,70]])box(DOWN,M.uwall,x,UY+1.1,z,w,2.2,d);
const CORES=HOUSES.flatMap(H=>{const fr=frameOf(H);return H.cores.map(a=>{const [x,z]=fr.at(a,-4.5),e=H.front=='e',p=(mt,da,y,b,sa,sy,sb)=>fr.put(DOWN,mt,BOX,a+da,UY+y,b,sa,sy,sb);p(M.uwall,0,1.7,-4.5,3.9,3.4,6);p(M.ev,0,2.9,-4.5,3.96,.4,6.06);for(const d of[-.9,.9])p(M.steel,d,1.15,-1.47,1.2,2.3,.08);return[x,z,e?3:1.95,e?1.95:3]})});
let nU=0,nE=0;for(const [z,r] of[[-31.6,1],[-16.6,-1],[-11.4,1],[1.6,-1],[6.8,1],[31.4,-1]])for(let i=0;i<29;i++){const x=-41.4+i*2.65,cx=x;if(cx>34.6||CORES.some(c=>Math.abs(c[0]-cx)<c[2]+1.5&&Math.abs(c[1]-z)<c[3]+2.7))continue;nU++;const ev=z==31.4&&i<12;
 box(DOWN,M.line,x-1.32,UY+.01,z,.1,.02,5);if(ev){nE++;box(DOWN,M.ev,x,UY+.012,z,2.4,.02,4.8);box(DOWN,M.ev,x,UY+.7,z+2.7,.4,1.4,.25)}if(rnd(nU*5)<.58)car(DOWN,x,UY+.02,z,rnd(nU)<.5?PI/2:-PI/2);if(i%3==0)box(DOWN,M.conc,x-1.32,UY+1.7,z+r*2.1,.5,3.4,.5),box(DOWN,M.yel,x-1.32,UY+.6,z+r*2.1,.53,.5,.53)}
for(const z of[-24.2,-4.9,14,24])for(let x=-38;x<34;x+=9){box(DOWN,M.line,x,UY+.012,z,2.6,.02,.16);for(const s of[-1,1])box(DOWN,M.line,x+1,UY+.013,z+s*.3,.9,.02,.16,s*.75)}
$('nU').textContent=nU;$('nG').textContent=GUEST;$('nE').textContent=nE;
/* рампа */
{const l=Math.hypot(24,4.4),a=Math.atan2(4.4,24);put(RAMP,M.asph,BOX,40.5,-2.34,-4,6.8,.3,l,0,null,-a);for(let i=0;i<9;i++){const k=(i+.5)/9;put(RAMP,M.line,BOX,40.5,-.05-k*4.4-.1+.02,8-k*24,.12,.03,1.4,0,null,-a)}for(const x of[37,44])box(RAMP,M.uwall,x,-2.6,-4,.3,3.6,24)}
box(RAMP,M.ufl,40.5,UY-.32,-20,8.4,.6,9);const DARK=new T.Group;S.add(DARK);box(DARK,M.ink,40.5,UY+1.9,-23.5,8.4,4,.2);box(DARK,M.ink,36.4,UY+1.9,-20,.2,4,7);

/* ---- Улица и окружение ---- */
{const s=new T.Shape;s.moveTo(-420,-420);s.lineTo(420,-420);s.lineTo(420,420);s.lineTo(-420,420);const h=new T.Path;h.moveTo(-45,-35);h.lineTo(-45,35);h.lineTo(45,35);h.lineTo(45,-35);s.holes.push(h);const g=new T.ShapeGeometry(s);g.rotateX(-PI/2);g.translate(0,-.08,0);const m=new T.Mesh(g,M.land);m.receiveShadow=true;OUT.add(m)}
for(const [x,z,w,d] of[[0,-35.05,90,.1],[0,35.05,90,.1],[-45.05,0,.1,70],[45.05,0,.1,70]])box(OUT,M.earth,x,-2.6,z,w,5,d);
box(OUT,M.asph,0,-.03,48,840,.08,12);box(OUT,M.walk,-191.5,.02,38,457,.16,6);box(OUT,M.walk,232,.02,38,376,.16,6);box(OUT,M.asph,40.5,-.02,38.2,7,.1,7);box(OUT,M.walk,0,.02,57,840,.16,6);
for(let x=-240;x<240;x+=6)box(OUT,M.line,x,.02,48,3,.02,.14);for(let i=0;i<9;i++)box(OUT,M.line,-14,.02,43+i*1.25,4,.02,.6);
for(let x=-120;x<=120;x+=22)if(Math.abs(x-40)>6)lampp(OUT,x,41.2),lampp(OUT,x+8,54.6);
[[-92,-10,26,30,22],[-88,-62,30,20,34],[-30,-82,44,16,26],[34,-84,38,18,40],[92,-58,26,34,28],[96,2,28,40,18],[-110,20,24,20,14],[150,70,40,30,24],[-150,74,40,30,20],[140,-20,30,40,30],[-150,-30,34,40,26],[0,-140,60,20,34],[90,-130,50,20,24],[-90,-130,50,24,30]].forEach(([x,z,w,d,h])=>{h=Math.round(h/3.2)*3.2;box(OUT,M.city,x,h/2,z,w,h,d);box(OUT,M.cityR,x,h+.3,z,w+.4,.6,d+.4);box(OUT,M.cityR,x+w*.2,h+1.4,z,4,2.4,4)});
{const g=new T.PlaneGeometry(1500,150,110,14);g.rotateX(-PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i)/1500,Z=p.getZ(i)/150;let h=0;for(const [c,H,s] of[[-.38,70,.13],[-.2,96,.12],[-.04,78,.11],[.12,108,.13],[.28,84,.12],[.42,98,.13]])h=Math.max(h,H*(1-Math.abs(X-c)/s));h*=Math.max(0,1-Math.abs(Z)*2.05);p.setY(i,h+(h>2?(rnd(i)-.5)*h*.2:-2))}g.computeVertexNormals();const m=new T.Mesh(g,M.hill=mat('#7f8378',{roughness:1,tex:['concrete',2.5,1,30]}));m.position.z=-340;OUT.add(m)}
for(let i=0;i<64;i++){const a=rnd(i*3.3)*6.28,d=1+rnd(i*7.1)*.9,x=Math.cos(a)*56*d,z=Math.sin(a)*48*d-6;if(z>36&&z<62||Math.abs(x)<49&&Math.abs(z)<38||Math.abs(x)>76)continue;tree(OUT,x,z,1.1)}
flush();

/* шлагбаум */
box(UP,M.ink,37.2,.6,30.4,.5,1.2,.5);flush();const arm=new T.Group;for(let i=0;i<7;i++){const b=new T.Mesh(BOX,i%2?M.red:M.line);b.scale.set(.9,.12,.1);b.position.x=.45+i*.9;arm.add(b)}arm.position.set(37.3,1.1,30.4);UP.add(arm);
/* движущиеся машины */
function mover(c){const g=new T.Group,p=M.paint.clone();p.color.set(c);mats.push(p);for(const [m,ge] of[[p,CAR],[M.cglass,CAB],[p,ROOF],[M.tyre,WHEEL],[M.steel,HUB],[M.head,LH],[M.tail,LT]])g.add(new T.Mesh(ge,m));const b=new T.Mesh(BOX,M.blob);b.scale.set(4.5,.01,1.95);b.position.y=.03;g.add(b);S.add(g);return g}
const inCar=mover('#e2572b'),run=[[mover('#f2f2ee'),-1,45.2,15,0],[mover('#27507c'),1,50.8,13,60],[mover('#8d979b'),1,50.8,13,190],[mover('#22282c'),-1,45.2,15,150]];
const route=new T.CatmullRomCurve3([[150,0,45.2],[90,0,45.2],[56,0,45.2],[46,0,44],[42.4,0,39],[42.3,0,30],[42.3,0,18],[42.3,.02,9],[42.3,-2.15,-4],[42.3,-4.35,-16],[41.8,-4.38,-21],[37,-4.38,-24.2],[20,-4.38,-24.2],[-34,-4.38,-24.2]].map(p=>new T.Vector3(...p)),false,'centripetal');route.arcLengthDivisions=600;const RL=route.getLength();

/* контур на месте, откуда выехала квартира */
const pickE=new T.LineSegments(new T.EdgesGeometry(BOX),new T.LineBasicMaterial({color:'#f0a56a'}));UP.add(pickE);
const OUTM=11,rig=(k,view)=>{const P=PULL[k],F=P.F,R=F.r[view-2];
 if(view>1&&R){const c=R.c;return{p:P.pt(c[0],c[1],2.15,OUTM),l:P.pt(c[2],c[3],.75,OUTM),fov:R.k=='bath'||R.k=='hall'?78:66,room:1}}
 const D=view?Math.max(F.w*1.12,8)+6.5:0;if(view)return{p:P.pt(F.w/2-D*.12,DEP/2+D*.3,D*.98,OUTM),l:P.pt(F.w/2,DEP/2-.2,.6,OUTM),fov:35};
 const E=17+F.w*1.35;return{p:P.pt(F.w/2-E*.5,DEP+E*.95,E*.42,OUTM),l:P.pt(F.w/2,DEP/2,-1,OUTM*.6),fov:35}};

/* ---- Свет: день, закат, вечер. Отражения берутся с настоящих панорам неба ---- */
const KEY=[{p:[-70,96,84],c:'#fff3e2',i:3.9,h:.55,hc:'#dfe6ea',env:.8,exp:1.12,z:'#4d86b4',m:'#a9c8d8',l:'#e4e6dc',f:'#cdd8d6',s:'#fff2d8',lit:0},{p:[-112,34,62],c:'#ffb679',i:4.6,h:.42,hc:'#c9b7a8',env:.5,exp:1.06,z:'#40597f',m:'#c79a8e',l:'#f6c391',f:'#d3aa90',s:'#ffcf94',lit:.42},{p:[-50,110,60],c:'#8ea6dc',i:.5,h:.42,hc:'#5a6c9a',env:.55,exp:1.12,z:'#0a1322',m:'#1d2c44',l:'#4c4a5c',f:'#2b3346',s:'#6d7fa8',lit:1}].map(k=>({...k,p:new T.Vector3(...k.p),...Object.fromEntries(['c','hc','z','m','l','f','s'].map(n=>[n,new T.Color(k[n])]))}));
const hemi=new T.HemisphereLight('#fff','#7a6a54',.4),sun=new T.DirectionalLight('#fff',3);sun.castShadow=true;sun.shadow.mapSize.setScalar(phone||LITE?2048:4096);Object.assign(sun.shadow.camera,{left:-80,right:80,top:74,bottom:-64,near:5,far:360});sun.shadow.bias=-.0003;sun.shadow.normalBias=.09;sun.shadow.radius=2.2;S.add(hemi,sun,sun.target);
/* Ламп много, а источников света всего четыре: каждый кадр они достаются тем лампам, что ближе к взгляду. Лишний источник сперва гаснет, потом переезжает */
const LAMPS=[[10,3.6,35.5,'#ffcf94',55,34,1.7],[26,3.4,36.5,'#ffb265',60,34,1.7],[-34,3,32,'#fff0d8',85,34,1.7],[-17,6,6,'#ffcf94',70,34,1.7],[6,6,2,'#ffdcb0',90,34,1.7],[34,6,6,'#ffdcb0',110,40,1.7],[-22,6,0,'#fff1dc',1.4,70,1.4],[22,6,4,'#fff1dc',1.4,70,1.4],[0,0,0,'#ffd9a8',1,20,1.5]].map(([x,y,z,c,p,d,q],i)=>({v:new T.Vector3(x,y,z),c:new T.Color(c),p,d,q,k:i<6?'up':i<8?'park':'room',I:0,w:0}));
const SLOT=[0,1,2,3].map(()=>{const l=new T.PointLight('#fff',0,34,1.7);S.add(l);return{l,a:null,g:0}});
function lampsUpdate(n,dt,snap){for(const a of LAMPS){a.I=a.k=='up'?a.p*n*n*(lg>5?1:0):a.k=='park'?mix(85,300,n)*cl(lift/20):roomI;a.w=a.I/(1+a.v.distanceToSquared(cl2)/500)*(a.k=='room'?50:1)}
 const best=LAMPS.filter(a=>a.I>.05).sort((a,b)=>b.w-a.w).slice(0,4);for(const s of SLOT)if(s.a&&!best.includes(s.a)){s.g=snap?0:Math.max(0,s.g-dt*4);if(!s.g)s.a=null}
 for(const a of best)if(!SLOT.some(s=>s.a===a)){const s=SLOT.find(s=>!s.a);if(s){s.a=a;s.g=0;s.l.color.copy(a.c);s.l.distance=a.d;s.l.decay=a.q}}
 for(const s of SLOT){if(s.a&&best.includes(s.a))s.g=snap?1:Math.min(1,s.g+dt*3);s.l.intensity=s.a?s.a.I*s.g:0;if(s.a){s.l.position.copy(s.a.v);if(s.a.k=='up')s.l.position.y+=lift}}}
let roomI=0;const roomL=LAMPS[8];
const SKY=new T.Mesh(new T.SphereGeometry(800,48,32),new T.ShaderMaterial({side:1,depthWrite:false,fog:false,uniforms:{z:{value:new T.Color},m:{value:new T.Color},l:{value:new T.Color},s:{value:new T.Color},d:{value:new T.Vector3},n:{value:0}},vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 p;uniform vec3 z,m,l,s,d;uniform float n;float h(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.54);}float v(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float b(vec2 q){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*v(q);q=q*2.03+7.1;w*=.5;}return a;}
 void main(){vec3 q=normalize(p);float y=max(q.y,0.);vec3 c=mix(l,m,smoothstep(0.,.22,y));c=mix(c,z,smoothstep(.12,.75,y));float g=max(dot(q,normalize(d)),0.);c+=s*(pow(g,6.)*.22+pow(g,90.)*.5)*(1.-n*.8);vec2 u=q.xz/(y+.16);float k=smoothstep(.5,.86,b(u*vec2(.75,1.9)+3.))*smoothstep(.02,.2,y);c=mix(c,mix(l,s,.45)*(1.05-.75*n),k*.55);if(n>.6){float t=step(.9975,h(floor(q.xz/(y+.3)*190.)));c+=t*.5*(n-.6)*2.5*smoothstep(.15,.5,y);}gl_FragColor=vec4(c,1.);}`}));SKY.frustumCulled=false;SKY.renderOrder=-1;S.add(SKY);
const PM=new T.PMREMGenerator(R),ENV=[];
{const HD=['park','venice','night'],exr=new EXRLoader().setDataType(T.FloatType),warm=[[1.02,1,.96],[1.08,1,.9],[.95,1,1.08]];HD.forEach((n,i)=>{LM.itemStart(n);import(`https://cdn.jsdelivr.net/npm/@pmndrs/assets@1.7.0/hdri/${n}.exr.js`).then(m=>{const d=atob(m.default.split(',')[1]),u=new Uint8Array(d.length);for(let j=0;j<d.length;j++)u[j]=d.charCodeAt(j);const e=exr.parse(u.buffer),t=new T.DataTexture(e.data,e.width,e.height,e.format,e.type);t.colorSpace=T.LinearSRGBColorSpace;t.minFilter=t.magFilter=T.LinearFilter;t.flipY=false;{/* оттенок неба приглушаем, чтобы белые стены оставались белыми */const a=t.image.data,w=warm[i],k=.28;for(let j=0;j<a.length;j+=4){const y=Math.min(30,a[j]*.25+a[j+1]*.65+a[j+2]*.1);for(let c=0;c<3;c++)a[j+c]=(y+(Math.min(30,a[j+c])-y)*k)*w[c]}t.needsUpdate=true}t.mapping=T.EquirectangularReflectionMapping;ENV[i]=PM.fromEquirectangular(t).texture;t.dispose();dirty=true}).catch(e=>console.warn('env',n,e)).finally(()=>LM.itemEnd(n))})}

/* ---- Камера: по одному ракурсу на главу ---- */
const POSE=()=>[[[-66,50,104],[0,14,0]],[[-13,17,66],[13,13,18]],ROOFS[rf].c,[[-13,27,47],[-5,0,-4]],TEN[ten].c,[[73,27,46],[36,0,6]],[[-48,31,92],[3,11,0]],null].map((p,i)=>i==7?rig(apt,view):{p:p[0],l:p[1],fov:35});
const sec=[...document.querySelectorAll('.ch')],names=['top','facade','roofs','yard','shops','entry','parking','homes'],links=[...document.querySelectorAll('nav a:not(.logo)')];
/* ---- Постобработка: затенение в углах и мягкое свечение ламп ---- */
let FX=!phone,comp,ao,bloom;if(FX){comp=new EffectComposer(R,new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType}));ao=new N8AOPass(S,cam,4,4);Object.assign(ao.configuration,{aoRadius:2.4,distanceFalloff:1,intensity:2.6,halfRes:true,depthAwareUpsampling:true,gammaCorrection:false});ao.configuration.color.set('#0b1010');ao.setQualityMode(LITE?'Performance':'Medium');/* проверка прозрачности рисует сцену ещё дважды, стеклу она не нужна */ao.configuration.transparencyAware=false;ao.autoDetectTransparency=false;ao.beautyRenderTarget.samples=LITE?2:4;comp.addPass(ao);if(!LITE){bloom=new UnrealBloomPass(new T.Vector2(4,4),.0,.5,1);comp.addPass(bloom)}comp.addPass(new OutputPass)}
let shReq=true,shC=9,tops=[],Wd=1,Ht=1,prCap=1,on=true,yaw=0,yawT=0,drag=null,lift=0,lw=calm?60:0,lg=calm?60:0,td=tod,dirty=true,fv=35,rm=0,cp=new T.Vector3(...POSE()[0].p),cl2=new T.Vector3(...POSE()[0].l),chWas=0,vWas=0,aWas=1;
const fit=()=>{const w=cv.clientWidth,h=cv.clientHeight;if(!w)return;Wd=w;Ht=h;const pr=Math.max(.5,Math.min(devicePixelRatio,2,Math.sqrt((phone?1.6e6:LITE?1.5e6:4e6)/(w*h)))*prCap);R.setPixelRatio(pr);R.setSize(w,h,false);if(comp){comp.setPixelRatio(pr);comp.setSize(w,h)}cam.aspect=w/h;cam.updateProjectionMatrix()};new ResizeObserver(fit).observe(cv);fit();
new IntersectionObserver(e=>on=e[e.length-1].isIntersecting).observe(cv);
cv.onpointerdown=e=>{drag=[e.clientX,yawT];cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(drag)yawT=drag[1]-(e.clientX-drag[0])*.006};cv.onpointerup=cv.onpointercancel=()=>drag=null;
const measure=()=>{const b=$('chs').offsetTop;tops=sec.map(s=>[s.offsetTop+b,s.offsetHeight])};new ResizeObserver(measure).observe($('chs'));measure();
const a3=new T.Vector3,b3=new T.Vector3;
function step(dt,t,snap){const vh=innerHeight,y=scrollY+vh*.45;let i=0;tops.forEach((s,k)=>{if(y>=s[0])i=k});const f=cl((y-tops[i][0])/tops[i][1]),P=POSE(),j=Math.min(i+1,P.length-1),k=sm(cl((f-.68)/.32));
 const now=k>.5?j:i;if(now!==chWas){chWas=now;yawT=0;links.forEach(l=>l.classList.toggle('on',l.hash=='#'+names[now]))}
 const e=snap||calm?1:cl(dt*3.4);a3.set(...P[i].p).lerp(b3.set(...P[j].p),k);cp.lerp(a3,e);a3.set(...P[i].l).lerp(b3.set(...P[j].l),k);cl2.lerp(a3,e);fv+=(mix(P[i].fov,P[j].fov,k)-fv)*e;const inR=P[now].room?1:0;rm+=(inR-rm)*e;if(view!==vWas||apt!==aWas){vWas=view;aWas=apt;yawT=0}yaw+=(yawT-yaw)*(snap||calm?1:cl(dt*8));
 /* стадии стройки */
 const go=(v,to)=>calm||snap?to:v<to?Math.min(to,v+dt*17):Math.max(to,v-dt*34);const w0=lw,g0=lg,l0=lift;lw=go(lw,stage>0?52:0);lg=go(lg,stage>1&&lw>8?Math.min(52,lw>=52?52:lw-7):0);
 const lt=i==6?1-(j==7?k:0):j==6?k:0;lift+=((lt*33)-lift)*(snap||calm?1:cl(dt*4));if(Math.abs(lift)<.02)lift=0;UP.position.y=lift;pWall.constant=lift+lw;pWin.constant=lift+lg;
 /* день и вечер */
 const d0=td;td=calm||snap?tod:td+cl(tod-td,-dt*.8,dt*.8);const kA=KEY[Math.min(1,Math.floor(td))],kB=KEY[Math.min(1,Math.floor(td))+1],kt=sm(td-Math.min(1,Math.floor(td))),n=mix(kA.lit,kB.lit,kt),nn=Math.max(0,td-1);
 if(w0!==lw||g0!==lg||Math.abs(l0-lift)>.01||d0!==td||dirty){shReq=true;dirty=false;const K=q=>mix(kA[q],kB[q],kt),C=(o,q)=>o.lerpColors(kA[q],kB[q],kt);sun.position.lerpVectors(kA.p,kB.p,kt);C(sun.color,'c');sun.intensity=K('i');hemi.intensity=K('h');C(hemi.color,'hc');C(S.fog.color,'f');R.toneMappingExposure=K('exp');const u=SKY.material.uniforms;for(const q of['z','m','l','s'])C(u[q].value,q);u.d.value.copy(sun.position);u.n.value=nn;
  const E=ENV[Math.round(td)]||ENV[0]||ENV[1];if(E)S.environment=E;const ei=K('env');mats.forEach(m=>m.envMapIntensity=ei*(m.metalness>.3?1.5:1));
  M.lit.emissiveIntensity=1.7*n;M.lit2.emissiveIntensity=1.35*n;M.inner.emissiveIntensity=mix(.1,.95,n);M.goods.emissiveIntensity=.06*n;M.lamp.emissiveIntensity=mix(.1,4.5,n);M.lampI.emissiveIntensity=mix(.4,3.4,n);M.screen.emissiveIntensity=mix(.15,.9,n);M.head.emissiveIntensity=mix(.1,4,n);M.tail.emissiveIntensity=mix(.05,2.4,n);signs.forEach(s=>s[0].emissiveIntensity=mix(.03,.8,n));if(bloom){bloom.strength=mix(0,.34,n);bloom.enabled=n>.2}}
 /* движение */
 for(const [m,dir,z,v,o] of run){const x=((t*v+o)%340)-170;m.position.set(dir*x,.02,z);m.rotation.y=dir>0?0:PI}
 const D=(t*9.5+70)%(RL+60),u=cl(D/RL);route.getPointAt(u,inCar.position);route.getTangentAt(u,a3);inCar.rotation.set(0,Math.atan2(-a3.z,a3.x),Math.asin(cl(a3.y,-1,1)),'YXZ');const nz=inCar.position.z,near=inCar.position.x<46&&nz<43&&nz>23;arm.rotation.z+=((near?1.35:0)-arm.rotation.z)*cl(dt*5+(snap?1:0));inCar.visible=D<RL&&(lift>0||nz>-15);
 /* квартира выезжает из дома на своём этаже */
 let mv=0;PULL.forEach((p,n)=>{const to=now==7&&n==apt&&lift<8?OUTM:0,s0=p.s;p.s=snap||calm?to:p.s+(to-p.s)*cl(dt*3);if(Math.abs(to-p.s)<.01)p.s=to;if(p.s!==s0){mv=1;p.g.position.set(Math.sin(p.fr.ry)*p.s,0,Math.cos(p.fr.ry)*p.s)}});if(mv)shReq=true;
 {const p=PULL[apt],F=p.F;pickE.visible=p.s>.3;pickE.position.set(...p.pt(F.w/2,DEP/2+.15,FH/2));p.fr.ry?pickE.scale.set(DEP+.7,FH,F.w):pickE.scale.set(F.w,FH,DEP+.7);roomL.v.set(...p.pt(F.w/2,DEP/2,3.4,p.s));roomI=p.s>1?mix(5,30,n)*cl((p.s-1)/6):0;roomL.d=F.w+10}
 DOWN.visible=lift>0;DARK.visible=!DOWN.visible;PULL.forEach((p,m)=>p.inn.visible=p.s>0||(now>5&&m==apt));lampsUpdate(n,dt,snap);
 /* тени пересчитываем не чаще каждого четвёртого кадра */
 if(shReq&&(snap||++shC>3)){R.shadowMap.needsUpdate=true;shReq=false;shC=0}
 const mob=innerWidth<=860,far=mix(Math.max(1,(mob?1.12:1.5)/cam.aspect),1,rm);S.fog.near=150*far;S.fog.far=520*far;
 if(inR){/* в комнате поворачивается взгляд, а не камера */a3.copy(cl2).sub(cp).applyAxisAngle(b3.set(0,1,0),-yaw).add(cp);cam.position.copy(cp);cam.lookAt(a3)}
 else{a3.copy(cp).sub(cl2).applyAxisAngle(b3.set(0,1,0),yaw).multiplyScalar(i==4&&k<.5?Math.max(1,far*.7):far).add(cl2);a3.y=Math.max(2,a3.y);cam.position.copy(a3);cam.lookAt(cl2)}
 cam.fov=fv+(mob?rm*8:0);cam.near=rm>.5?.08:.5;
 cam.setViewOffset(Wd,Ht,mob?0:-Math.min(230,Wd*.15),mob?Ht*.2:0,Wd,Ht);SKY.position.copy(cam.position);if(ao){ao.configuration.aoRadius=mix(2.4,.55,rm);ao.configuration.distanceFalloff=mix(1,.5,rm)}if(FX)comp.render();else R.render(S,cam);}
window.step=step;let last=performance.now(),T0=0,slow=0,fr=0,ready=false;
/* если половина кадров не успевает за 45 кадров подряд, снижаем разрешение */
const tune=ms=>{if(ms>250)return;fr++;if(ms>24)slow++;if(fr==45){if(slow>22&&prCap>.6){prCap*=.85;fit()}slow=fr=0}};
/* Прогрев за экраном загрузки: шейдеры, текстуры и геометрия готовятся заранее, чтобы прокрутка не спотыкалась */
async function begin(){if(ready||begin.on)return;begin.on=1;dirty=true;const vis=[DOWN,...PULL.map(p=>p.inn)];
 try{step(0,0,true);vis.forEach(o=>o.visible=true);await R.compileAsync(S,cam);for(const t of[...Object.values(texC),...Object.values(texN),LEAF])R.initTexture(t);vis.forEach(o=>o.visible=true);if(FX)comp.render();else R.render(S,cam)}catch(e){console.warn(e)}
 if(!calm){lw=lg=0}dirty=true;ready=true;last=performance.now();$('load').classList.add('done')}
if(!location.hash.includes('still'))requestAnimationFrame(function loop(n){const ms=n-last,dt=cl(ms/1e3,0,.05);last=n;if(ready&&on&&!document.hidden){tune(ms);T0+=dt;step(dt,T0)}requestAnimationFrame(loop)});
window.info=()=>({...R.info.render,gpu:GPU,lite:LITE,cap:prCap});
/* экран загрузки */
LM.onProgress=(u,a,b)=>$('load').style.setProperty('--p',a/b);LM.onLoad=begin;setTimeout(begin,12000);
}catch(e){console.error(e);$('load').classList.add('done');$('gl').style.display='none';$('bar').style.display='none'}
