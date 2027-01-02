/* Forgatható 3D gyakorlatbemutató az apphoz. Egyetlen vászon és megjelenítő van: a gyakorlatlap megnyitásakor kerül a helyére, bezáráskor megáll.
   A fájlokat (modell, kézformák, mozgások) csak az első megnyitáskor tölti le, utána a service worker tárolja. */
import * as THREE from 'three';
import {buildFigure,lights} from './figure.js';
import {MOT,GRIPS} from './motions.js';
const D=Math.PI/180,TAU=2*Math.PI;
const getJ=async u=>{const r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
let api=null;
export const load=base=>api||(api=init(base).catch(e=>{api=null;throw e}));
async function init(base){
const cv=document.createElement('canvas');cv.className='ex3cv';cv.tabIndex=0;cv.setAttribute('role','img');
const [hdr,HI,haloJ,armJ,muJ]=await Promise.all([getJ(base+'model.json'),getJ(base+'hands.json'),getJ(base+'halo.json'),getJ(base+'arm.json'),getJ(base+'mu.json')]);
const bin=Uint8Array.from(atob(hdr.b64),c=>c.charCodeAt(0)).buffer,an=hdr.anim;
const isDark=()=>document.documentElement.dataset.theme==='dark';
const ren=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;ren.toneMapping=THREE.ACESFilmicToneMapping;ren.toneMappingExposure=1.02;
const scene=new THREE.Scene();lights(scene,isDark());
const fig=buildFigure(hdr,bin,{arm:armJ,mu:muJ}),B=n=>fig.bones[fig.index[n]],H=n=>hdr.bones[fig.index[n]].h;
const body=new THREE.Group();body.add(fig.group);scene.add(body);
const REST=fig.bones.map(b=>b.position.clone());
/* a karcsontok a mellkashoz (spine01) képest vannak megadva */
const chest=B('spine01'),hc=H('spine01');for(const n of an.names)chest.add(B(n));
/* kéz: az ujjak nem csontokkal, hanem fogásonként illesztett kézformákkal mozognak; a kéz minden pontja a csuklóhoz tartozik */
const u8=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const sg=fig.meshes.skin.geometry,sP=sg.attributes.position,sN=sg.attributes.normal,hv={};sP.setUsage(THREE.DynamicDrawUsage);sN.setUsage(THREE.DynamicDrawUsage);
{const si=sg.attributes.skinIndex.array,mp=hdr.bones.map((b,i)=>/^(finger|metacarpal)/.test(b.n)?fig.index['wrist.'+b.n.slice(-1)]:i);for(let i=0;i<si.length;i++)si[i]=mp[si[i]]}
for(const s of['L','R']){const i=new Uint16Array(u8(HI.v[s]).buffer),b=new Float32Array(i.length*3);for(let k=0;k<i.length;k++)for(let c=0;c<3;c++)b[3*k+c]=sP.array[3*i[k]+c];hv[s]={i,b,key:''}}
/* vállalak-súlyok: mód → oldal → kocka×K */
const readShape=(j,k)=>{const o={};for(const m in j.sh){o[m]={};for(const s of['L','R'])o[m][s]=Float32Array.from(new Int16Array(u8(j.sh[m][s]).buffer),x=>x/32767)}return o};
const sc_=new Float32Array(64),pmI=new THREE.Matrix4();
function setShape(sh,f,F){const K=fig.armK,a=((Math.floor(f)%F)+F)%F,b=(a+1)%F,t=f-Math.floor(f);for(const s of['L','R']){sc_.fill(0);const mix=(v,q)=>{for(let k=0;k<K;k++)sc_[k]+=(v[a*K+k]*(1-t)+v[b*K+k]*t-sc_[k])*q};mix(sh.ok[s],1);for(const m in sh)if(m!=='ok'&&w[m]>.001)mix(sh[m][s],w[m]);const u=fig.ps['ps'+s].value;for(let k=0;k<K/4;k++)u[k].fromArray(sc_,4*k)}}
function chestM(){fig.group.updateWorldMatrix(true,true);pmI.copy(fig.group.matrixWorld).invert().multiply(chest.matrixWorld);fig.ps.psM.value.setFromMatrix4(pmI)}
const readHand=o=>{for(const n in o.g)for(const s in o.g[n]){const g=o.g[n][s];o.g[n][s]={p:new Int16Array(u8(g.p).buffer),n:new Int8Array(u8(g.n).buffer)}}return o};
/* f: képkocka; a kézformák súlyozott keveréke */
function setHands(o,f,F){for(const s of['L','R']){const h=hv[s],a=Math.floor(f)%F,t=f-Math.floor(f),m=[];for(const[n,w]of o.u[s]){const v=typeof w==='number'?w:w[a]+(w[(a+1)%F]-w[a])*t;if(v>.002)m.push([o.g[n][s],v,n])}
  const key=ex+m.map(x=>x[2]+x[1].toFixed(3)).join();if(key===h.key)continue;h.key=key;let W=0;for(const x of m)W+=x[1];const P=sP.array,N=sN.array;
  for(let k=0;k<h.i.length;k++){let x=0,y=0,z=0,p=0,q=0,r=0;for(const[g,v]of m){const j=3*k;x+=v*g.p[j];y+=v*g.p[j+1];z+=v*g.p[j+2];p+=v*g.n[j];q+=v*g.n[j+1];r+=v*g.n[j+2]}const e=1e-5/W,d=3*h.i[k],l=Math.hypot(p,q,r)||1;
   P[d]=h.b[3*k]+x*e;P[d+1]=h.b[3*k+1]+y*e;P[d+2]=h.b[3*k+2]+z*e;N[d]=p/l;N[d+1]=q/l;N[d+2]=r/l}
  sP.needsUpdate=sN.needsUpdate=true}}

/* kettlebell: 16 kg-os öntöttvas harang arányai: széles, íves fül, alul befelé kanyarodó szárak, sárga nyakgyűrű, bemélyített felirat */
const HP=[[-.052,-.032],[-.0640,-.0388],[-.0755,-.0485],[-.0830,-.0660],[-.0888,-.0900],[-.0905,-.1120],[-.0835,-.1335],[-.0625,-.1470],[-.0375,-.1538],[0,-.1575]];
const grain=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),d=x.createImageData(256,256);for(let i=0;i<65536;i++){const v=118+Math.random()*60;d.data.set([v,v,v,255],4*i)}x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
const ballMat=()=>{const c=document.createElement('canvas');c.width=2048;c.height=1024;const x=c.getContext('2d'),d=x.createImageData(2048,1024);for(let i=0;i<2097152;i++){const v=150+Math.random()*50;d.data.set([v,v,v,255],4*i)}x.putImageData(d,0,0);
 /* a felirat a gömb mindkét lapján, a talp felé olvasva */
 x.textAlign='center';x.fillStyle='#3a3a3a';for(const u of[0,1024,2048]){x.save();x.translate(u,512);x.rotate(Math.PI);x.font='600 190px Onest,system-ui,sans-serif';x.fillText('16',0,-20);x.font='600 92px Onest,system-ui,sans-serif';x.fillText('KG',0,82);x.restore()}
 const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.anisotropy=8;return new THREE.MeshStandardMaterial({color:0x232225,roughness:.78,metalness:.12,bumpMap:t,bumpScale:2.2})};
function makeBell(){const g=new THREE.Group(),r=.079,yb=.0625,hr=.015,V2=(x,y)=>new THREE.Vector2(x,y);
 const mat=(c,u,v,ro=.78)=>{const t=grain.clone();t.repeat.set(u,v);t.needsUpdate=true;return new THREE.MeshStandardMaterial({color:c,roughness:ro,metalness:.12,bumpMap:t,bumpScale:.35})};
 const a0=Math.acos(yb/r),pr=[V2(0,yb),V2(r*Math.sin(a0)-.004,yb)];for(let i=0;i<=40;i++){const a=a0+.035+(Math.PI-a0-.035)*i/40;pr.push(V2(Math.max(0,r*Math.sin(a)),r*Math.cos(a)))}
 const ball=new THREE.Mesh(new THREE.LatheGeometry(pr.reverse(),64),ballMat());
 const crv=new THREE.CatmullRomCurve3([...HP,...HP.slice(0,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>new THREE.Vector3(x,y,0)));
 /* a cső a gömb felé kiszélesedik, így lágyan fut bele a testbe */
 const tube=(u0,u1,n,rf,m)=>{const R=22,P=[],I=[],U=[],c=new THREE.Vector3(),t=new THREE.Vector3(),z=new THREE.Vector3(0,0,1),b=new THREE.Vector3();for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n;crv.getPointAt(u,c);crv.getTangentAt(u,t);b.crossVectors(z,t).normalize();const q=rf(u);for(let k=0;k<=R;k++){const a=k/R*TAU,co=Math.cos(a)*q,si=Math.sin(a)*q;P.push(c.x+b.x*co,c.y+b.y*co,c.z+si);U.push(k/R,u*4)}}
  for(let i=0;i<n;i++)for(let k=0;k<R;k++){const a=i*(R+1)+k,d=a+R+1;I.push(a,a+1,d,a+1,d+1,d)}const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);G.computeVertexNormals();m.side=THREE.DoubleSide;return new THREE.Mesh(G,m)};
 const L=crv.getLength(),e=.0345/L,rad=u=>{const s=Math.min(u,1-u)*L,k=Math.max(0,1-Math.max(0,s-.013)/.024);return hr+.0105*k*k};
 const h=tube(e,1-e,96,rad,mat(0x262528,3,5,.72)),ring=()=>mat(0xe0a02c,3,1,.6);
 for(const m of[ball,h,tube(0,e,14,rad,ring()),tube(1-e,1,14,rad,ring())]){m.castShadow=m.receiveShadow=true;g.add(m)}chest.add(g);return g}
/* kézisúlyzó: hatszögletű gumírozott fejek, recés acélfogantyú, sárga gyűrű; a méretek a mozgásszámítással azonosak */
function makeDumbbell(o){const g=new THREE.Group(),add=(G,m,x=0)=>{const e=new THREE.Mesh(G,m);e.position.x=x;e.castShadow=e.receiveShadow=true;g.add(e);return e};
 const gr=grain.clone();gr.repeat.set(3,3);gr.needsUpdate=true;const rub=new THREE.MeshStandardMaterial({color:0x232427,roughness:.82,metalness:.05,bumpMap:gr,bumpScale:.4}),yel=new THREE.MeshStandardMaterial({color:0xe0a02c,roughness:.6,metalness:.12});
 const kc=document.createElement('canvas');kc.width=kc.height=64;const kx=kc.getContext('2d');kx.fillStyle='#888';kx.fillRect(0,0,64,64);kx.lineWidth=9;kx.strokeStyle='#333';kx.beginPath();for(const d of[-64,0,64]){kx.moveTo(d,0);kx.lineTo(d+64,64);kx.moveTo(d+64,0);kx.lineTo(d,64)}kx.stroke();const kt=new THREE.CanvasTexture(kc);kt.wrapS=kt.wrapT=THREE.RepeatWrapping;kt.repeat.set(26,30);kt.anisotropy=8;
 const steel=new THREE.MeshStandardMaterial({color:0xa9adb3,roughness:.42,metalness:.45,bumpMap:kt,bumpScale:.5});
 add(new THREE.CylinderGeometry(o.hr,o.hr,2*o.hl+.01,40).rotateZ(Math.PI/2),steel);
 const b=.007,ap=o.r*.985-b,sh=new THREE.Shape();for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3;sh[i?'lineTo':'moveTo'](ap*Math.cos(a),ap*Math.sin(a))}sh.closePath();
 const H=new THREE.ExtrudeGeometry(sh,{depth:o.hw-2*b,bevelThickness:b,bevelSize:b,bevelSegments:4,steps:1});H.translate(0,0,-(o.hw-2*b)/2);H.rotateY(Math.PI/2);
 const tc=document.createElement('canvas');tc.width=tc.height=256;const tx=tc.getContext('2d');tx.textAlign='center';tx.fillStyle='#c9ccd2';tx.font='600 132px Onest,system-ui,sans-serif';tx.fillText('10',128,150);tx.font='600 52px Onest,system-ui,sans-serif';tx.fillText('KG',128,212);const tt=new THREE.CanvasTexture(tc);tt.colorSpace=THREE.SRGBColorSpace;tt.anisotropy=8;
 for(const s of[-1,1]){add(H,rub,s*(o.hl+o.hw/2));add(new THREE.CylinderGeometry(o.hr+.007,o.hr+.007,.007,40).rotateZ(Math.PI/2),yel,s*(o.hl-.0015));
  const f=add(new THREE.PlaneGeometry(.062,.062).rotateY(s*Math.PI/2),new THREE.MeshStandardMaterial({map:tt,transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-1}),s*(o.hl+o.hw+.0004));f.castShadow=false}
 chest.add(g);return g}
/* pad: párnázott fekvőfelület két lábbal */
function makeBench(o){const g=new THREE.Group(),y=-.818,L=o.z0-o.z1,zc=(o.z0+o.z1)/2,add=(G,m,x,h,z)=>{const e=new THREE.Mesh(G,m);e.position.set(x,y+h,z);e.castShadow=e.receiveShadow=true;g.add(e)};
 const rr=(w,l,r)=>{const s=new THREE.Shape(),a=w/2,b=l/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);return s};
 const e=.012,T=.07,P=new THREE.ExtrudeGeometry(rr(o.w-2*e,L-2*e,.03),{depth:T-2*e,bevelThickness:e,bevelSize:e,bevelSegments:6,curveSegments:10});P.rotateX(-Math.PI/2);
 const vin=new THREE.MeshStandardMaterial({color:0x2b2d31,roughness:.62,metalness:.04}),fr=new THREE.MeshStandardMaterial({color:0x8d9197,roughness:.45,metalness:.35});
 if(o.inc){/* ferde pad: ülés és háttámla */
  const S1=(w,l)=>{const Q=new THREE.ExtrudeGeometry(rr(w-2*e,l-2*e,.03),{depth:T-2*e,bevelThickness:e,bevelSize:e,bevelSegments:6,curveSegments:10});Q.rotateX(-Math.PI/2);Q.translate(0,-T+e,0);const m=new THREE.Mesh(Q,vin);m.castShadow=m.receiveShadow=true;g.add(m);return m},a=o.inc*Math.PI/180,H=new THREE.Vector3(0,y+o.hy,o.h0z||0),ax=new THREE.Vector3(0,Math.sin(a),-Math.cos(a)),nb=new THREE.Vector3(0,-Math.cos(a),-Math.sin(a)),up=nb.clone().negate();
  const L2=o.len||.86,s0=o.s0??.02,bk=S1(o.w,L2);bk.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1,0,0),up,new THREE.Vector3().crossVectors(new THREE.Vector3(1,0,0),up)));bk.position.copy(H).addScaledVector(ax,s0+L2/2).addScaledVector(nb,o.back-.004);
  const roll=(R)=>{for(const[h,z,w,q]of R){const c=new THREE.Mesh(new THREE.CylinderGeometry(q,q,w,36).rotateZ(Math.PI/2),vin);c.position.set(0,y+h,z);c.castShadow=c.receiveShadow=true;g.add(c);bar(V(0,y+h,z),V(0,y+R[0][0],R[0][1]),.04)}};
  const sd=o.sd||.30,se=S1(o.w+.04,sd);se.visible=!o.noseat;se.position.set(0,y+o.top,sd/2-.12);se.rotation.x=o.tilt??-.06;
  const bar=(A,B2,w)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,w,A.distanceTo(B2)),fr);m.position.copy(A).lerp(B2,.5);m.lookAt(B2);m.castShadow=m.receiveShadow=true;g.add(m)},P0=H.clone().addScaledVector(nb,o.back+T+.03),P1=P0.clone().addScaledVector(ax,s0+L2*.72),zf=sd/2-.05,zb=Math.min(P1.z,-.30);
  const V=(x,Y,z)=>new THREE.Vector3(x,Y,z);if(o.nob)bk.visible=false;else{bar(P0.clone().addScaledVector(ax,s0+.04),P1,.05);bar(P1,V(0,y+.05,zb-.02),.05)}if(o.roll){roll(o.roll);const q=P0.clone().addScaledVector(ax,s0+.04);bar(q,V(0,y+o.roll[0][0],o.roll[0][1]),.05);bar(q.clone(),V(0,y+.05,zf),.055)}else bar(V(0,y+o.top-T-.02,zf),V(0,y+.05,zf),.055);bar(V(0,y+.045,zf+.05),V(0,y+.045,zb-.05),.055);for(const z of[zf+.05,zb-.05])add(new THREE.BoxGeometry(.42,.035,.06),fr,0,.0175,z);g.visible=false;scene.add(g);return g}
 add(P,vin,0,o.top-T+e,zc);if(o.w>.6){add(new THREE.BoxGeometry(o.w-.16,.04,.06),fr,0,o.top-T-.02,zc);for(const x of[-1,1]){add(new THREE.BoxGeometry(.055,o.top-T-.075,.055),fr,x*(o.w/2-.17),(o.top-T-.04+.035)/2,zc);add(new THREE.BoxGeometry(.06,.035,.40),fr,x*(o.w/2-.17),.0175,zc)}g.visible=false;scene.add(g);return g}const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);add(B(.06,.04,L-.16),fr,0,o.top-T-.02,zc);
 for(const z of[o.z0-.17,o.z1+.17]){add(B(.055,o.top-T-.075,.055),fr,0,(o.top-T-.04+.035)/2,z);add(B(.40,.035,.06),fr,0,.0175,z)}
 g.visible=false;scene.add(g);return g}
/* edzőtermi gépek: álló váz + mozgó rész (rúd vagy szán) + kábel és súlytömb. A méretek a mozgásszámításból jönnek. */
function makeGym(kind,G){const FY=-.818,st=new THREE.Group(),mv=new THREE.Group(),V3=(x,y,z)=>new THREE.Vector3(x,y,z);
 const M=(c,ro,me)=>new THREE.MeshStandardMaterial({color:c,roughness:ro,metalness:me}),fr=M(0x8d9197,.45,.35),dk=M(0x2b2d31,.62,.04),chr=M(0xc3c7cc,.28,.55),blk=M(0x232427,.72,.08),yel=M(0xe0a02c,.6,.12);
 const put=(p,g,m,x=0,y=0,z=0)=>{const e=new THREE.Mesh(g,m);e.position.set(x,y,z);e.castShadow=e.receiveShadow=true;p.add(e);return e},box=(p,m,w,h,d,x,y,z)=>put(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
 const cyl=(p,m,r,l,ax,x,y,z,n=28)=>{const g=new THREE.CylinderGeometry(r,r,l,n);if(ax==='x')g.rotateZ(Math.PI/2);if(ax==='z')g.rotateX(Math.PI/2);return put(p,g,m,x,y,z)};
 const beam=(p,m,a,b,w,h=w)=>{const l=a.distanceTo(b),e=box(p,m,w,h,l,0,0,0);e.position.copy(a).lerp(b,.5);e.lookAt(b);return e};
 const pad=(p,w,l,t)=>{const s=new THREE.Shape(),r=.035,e=.012,a=w/2-e,b=l/2-e;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);const g=new THREE.ExtrudeGeometry(s,{depth:t-2*e,bevelThickness:e,bevelSize:e,bevelSegments:5,curveSegments:8});g.rotateX(-Math.PI/2);g.translate(0,-t+e,0);return put(p,g,dk)};/* a párna teteje: y=0 */
 let upd=()=>{},cal=()=>{};
 if(kind==='lat'||kind==='cable'){const P=V3(...G.pulley),zc=P.z+(kind==='lat'?.56:.34),top=P.y+.13,pr=.05;
  /* váz */
  for(const x of[-.2,.2]){box(st,fr,.045,top-FY,.06,x,(top+FY)/2,zc);box(st,fr,.05,.04,kind==='lat'?.48:.62,x,FY+.02,zc+(kind==='lat'?.05:-.02))}
  box(st,fr,.45,.05,.06,0,top,zc);box(st,fr,.45,.05,.06,0,FY+.05,zc);beam(st,fr,V3(0,top,zc+.02),V3(0,top,P.z-.03),.05);
  for(const z of[P.z+pr,zc]){for(const s of[-1,1])box(st,fr,.006,.13,.06,s*.02,top-.075,z);const w=cyl(st,blk,pr,.026,'x',0,P.y,z,40);cyl(st,chr,.012,.05,'x',0,P.y,z)}
  for(const x of[-.09,.09])cyl(st,chr,.009,top-FY-.06,'y',x,(top+FY)/2+.01,zc);
  /* súlytömb: a kiválasztott lapok együtt emelkednek */
  const n=14,h=.032,y0=FY+.10,k=kind==='lat'?7:5,stk=new THREE.Group();st.add(stk);for(let i=0;i<n;i++){const u=i>=n-k;box(u?stk:st,blk,.30,h-.004,.11,0,y0+(i+.5)*h,zc);box(u?stk:st,chr,.05,.012,.002,0,y0+(i+.5)*h,zc-.056)}
  box(stk,yel,.035,.014,.05,0,y0+(n-k+.5)*h,zc-.07);const yt=y0+n*h;box(stk,chr,.05,.05,.05,0,yt+.02,zc);
  const cab=M(0x1b1c1f,.5,.1),mk=()=>{const e=cyl(st,cab,.0032,1,'y',0,0,0,10);e.castShadow=false;return e},c1=mk(),c2=mk(),c3=mk(),Y=V3(0,1,0),d=V3(),q=V3(),set=(e,a,b)=>{d.copy(b).sub(a);const l=d.length();e.position.copy(a).lerp(b,.5);e.scale.set(1,l,1);e.quaternion.setFromUnitVectors(Y,d.multiplyScalar(1/l))};
  set(c2,V3(0,P.y+pr,P.z+pr),V3(0,P.y+pr,zc));
  /* rúd: x a tengelye, y a csiga felé */
  const L=kind==='lat'?.40:.25;cyl(mv,chr,.0155,2*L,'x',0,0,0,32);
  if(kind==='lat')for(const s of[-1,1]){const e=cyl(mv,chr,.0155,.18,'x',s*(L+.083),-.030,0,32);e.rotation.z=-s*.35;put(mv,new THREE.SphereGeometry(.0155,24,16),chr,s*L,0,0);const g=cyl(mv,blk,.0185,.13,'x',s*(L+.105),-.038,0,32);g.rotation.z=-s*.35}else for(const s of[-1,1])cyl(mv,blk,.020,.012,'x',s*L,0,0,32);
  cyl(mv,chr,.024,.045,'x',0,0,0,32);cyl(mv,chr,.007,.05,'y',0,.040,0);const t=put(mv,new THREE.TorusGeometry(.014,.004,10,28),yel,0,.075,0);
  let l0=0;upd=()=>{q.set(0,.088,0);mv.localToWorld(q);scene.worldToLocal(q);const b=V3(0,P.y,P.z);const l=q.distanceTo(b);if(!l0||l<l0)l0=l;const u=Math.max(0,l-G.l0);stk.position.y=u;set(c1,q,b);set(c3,V3(0,P.y,zc+pr*0),V3(0,yt+.04+u,zc))};
  if(kind==='lat'){const s=pad(st,.36,.34,.07);s.position.set(0,FY+G.seat,-.04);box(st,fr,.06,G.seat-.07,.06,0,FY+(G.seat-.07)/2,-.04);box(st,fr,.05,.04,zc+.10,0,FY+.02,zc/2-.06);box(st,fr,.42,.04,.05,0,FY+.02,-.16);
   const rz=.235,ry=G.ry;cyl(st,dk,.052,.50,'x',0,ry,rz,40);for(const x of[-.251,.251])cyl(st,fr,.03,.006,'x',x,ry,rz);box(st,fr,.045,ry-FY,.045,0,(ry+FY)/2,rz+.005)}}
 else if(kind==='gen'){/* listákból épített gép: c henger [tengely,r,h,x,y,z,anyag], b doboz [w,h,d,x,y,z,anyag,dőlés], p párna [w,l,t,x,y,z,dőlés], m gerenda [[x,y,z],[x,y,z],szélesség,anyag]; az álló rész y-ja a talajtól */
  const MT=[fr,dk,chr,blk,yel],bld=(g,L,oy)=>{for(const a of L.c||[])cyl(g,MT[a[6]||0],a[1],a[2],a[0],a[3],a[4]+oy,a[5],40);for(const a of L.b||[])box(g,MT[a[6]||0],a[0],a[1],a[2],a[3],a[4]+oy,a[5]).rotation.x=a[7]||0;for(const a of L.p||[]){const q=pad(g,a[0],a[1],a[2]);q.position.set(a[3],a[4]+oy,a[5]);q.rotation.x=a[6]||0}for(const a of L.m||[])beam(g,MT[a[3]||0],V3(a[0][0],a[0][1]+oy,a[0][2]),V3(a[1][0],a[1][1]+oy,a[1][2]),a[2])};
  bld(st,G,FY);bld(mv,G.v||{},0);let mv2=null;if(G.two){mv2=new THREE.Group();const f=new THREE.Group();bld(f,G.v||{},0);f.scale.x=-1;mv2.add(f);chest.add(mv2)}
  const cab=M(0x1b1c1f,.5,.1),mk=()=>{const e=cyl(st,cab,.0032,1,'y',0,0,0,10);e.castShadow=false;return e},Y=V3(0,1,0),d=V3(),set=(e,a,b)=>{d.copy(b).sub(a);const l=d.length();e.position.copy(a).lerp(b,.5);e.scale.set(1,l,1);e.quaternion.setFromUnitVectors(Y,d.multiplyScalar(1/l));return l},K=(G.k||[]).map(a=>({e:mk(),q:V3(...a.slice(0,3)),b:V3(a[3],a[4]+FY,a[5]),s:a[6]||0}));
  for(const a of G.w||[]){const w=cyl(st,blk,.05,.026,a[3]||'x',a[0],a[1]+FY,a[2],40);cyl(st,chr,.012,.05,a[3]||'x',a[0],a[1]+FY,a[2])}
  let stk=null,c3;if(G.s){const{x,z,k,top}=G.s,n=14,h=.032,y0=FY+.10,D_=G.s.d||0;for(const s of[-.09,.09])cyl(st,chr,.009,top-.08,'y',D_?x:x+s,FY+top/2+.02,D_?z+s:z);stk=new THREE.Group();st.add(stk);for(let i=0;i<n;i++){const u=i>=n-k;box(u?stk:st,blk,D_?.11:.30,h-.004,D_?.30:.11,x,y0+(i+.5)*h,z)}const yt=y0+n*h;box(stk,chr,.05,.05,.05,x,yt+.02,z);box(stk,yel,.05,.014,.05,x,y0+(n-k+.5)*h,z-(D_?0:.07));c3=mk();stk.yt=yt}
  let lk=0,qr=null;const qn=new THREE.Quaternion();cal=()=>{lk=1};/* a súlytömb alaphelyzetét a helyes mozdulat egy teljes köre adja */
  const q=V3();upd=()=>{let u=0;for(const c of K){const m=c.s&&mv2?mv2:mv;q.copy(c.q);if(c.s&&mv2)q.x*=-1;m.localToWorld(q);scene.worldToLocal(q);const l=set(c.e,q,c.b);if(!lk&&(c.l0==null||l<c.l0))c.l0=l;u=Math.max(u,l-(G.l0??c.l0))}if(stk){if(!K.length&&!G.s.g){/* forgókaros gép: a tömb a kar elfordulásával arányosan emelkedik */mv.getWorldQuaternion(qn);if(!qr)qr=qn.clone();u=(G.s.a||.17)*qr.angleTo(qn)}else if(!K.length){q.set(0,0,0);mv.localToWorld(q);scene.worldToLocal(q);u=Math.max(0,(q.y-FY-G.s.r0)*G.s.g)}u=Math.max(0,u);stk.position.y=u;set(c3,V3(G.s.x,stk.yt+.04+u,G.s.z),V3(G.s.x,FY+G.s.top,G.s.z))}};
  st.visible=false;scene.add(st);chest.add(mv);return{st,mv,mv2,upd,cal}}
 else if(kind==='bar'){/* olimpiai rúd: recés fogórész, gallér, forgó végek, tárcsák, szorító */
  const kc=document.createElement('canvas');kc.width=kc.height=64;const kx=kc.getContext('2d');kx.fillStyle='#888';kx.fillRect(0,0,64,64);kx.lineWidth=9;kx.strokeStyle='#333';kx.beginPath();for(const d of[-64,0,64]){kx.moveTo(d,0);kx.lineTo(d+64,64);kx.moveTo(d+64,0);kx.lineTo(d,64)}kx.stroke();const kt=new THREE.CanvasTexture(kc);kt.wrapS=kt.wrapT=THREE.RepeatWrapping;kt.repeat.set(26,120);kt.anisotropy=8;const kn=M(0xa9adb3,.42,.45);kn.bumpMap=kt;kn.bumpScale=.5;
  if(G.smith!=null){/* Smith-keret: a rúd függőleges sínen fut */const z=G.smith;for(const x of[-1,1]){const X=x*.60;cyl(st,chr,.016,2.02,'y',X,FY+1.05,z);box(st,fr,.07,2.10,.07,X,FY+1.05,z-.13);for(const h of[.05,2.07])box(st,fr,.06,.05,.24,X,FY+h,z-.04);box(st,fr,.06,.04,1.2,X,FY+.02,z);cyl(mv,blk,.034,.09,'y',X,0,0)}box(st,fr,1.27,.06,.06,0,FY+2.09,z-.13)}
  if(G.short){cyl(mv,kn,.0150,.96,'x',0,0,0,32);for(const s of[-1,1]){cyl(mv,chr,.028,.02,'x',s*.47,0,0,36);cyl(mv,chr,.022,.20,'x',s*.58,0,0,36)}}else cyl(mv,chr,.0145,1.31,'x',0,0,0,32);for(const s of[-1,1]){let x=G.short?.482:.686;if(!G.short){cyl(mv,kn,.0153,.47,'x',s*.36,0,0,32);cyl(mv,chr,.036,.03,'x',s*.670,0,0,40);cyl(mv,chr,.025,.415,'x',s*.892,0,0,40)}
   for(const[R,t]of G.plates){const pr=[[.026,-t/2],[.05,-t/2],[.055,-t/2+.004],[R*.62,-t/2+.004],[R*.86,-t/2+.004],[R*.90,-t/2],[R-.006,-t/2],[R,-t/2+.006],[R,t/2-.006],[R-.006,t/2],[R*.90,t/2],[R*.86,t/2-.004],[R*.62,t/2-.004],[.055,t/2-.004],[.05,t/2],[.026,t/2]].map(a=>new THREE.Vector2(a[0],a[1]));const g=new THREE.LatheGeometry(pr,72);g.rotateZ(Math.PI/2);put(mv,g,blk,s*(x+t/2),0,0);
    const w=document.createElement('canvas');w.width=w.height=512;const c=w.getContext('2d');c.translate(256,256);c.fillStyle='#d5d8dd';c.textAlign='center';c.textBaseline='middle';c.font='600 58px Onest,system-ui,sans-serif';for(const a of[0,Math.PI]){c.save();c.rotate(a);c.fillText(R>.2?'20 KG':R>.15?'10 KG':'5 KG',0,-176*.92);c.restore()}const tx=new THREE.CanvasTexture(w);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;const f=put(mv,new THREE.CircleGeometry(R*.99,48).rotateY(s*Math.PI/2),new THREE.MeshStandardMaterial({map:tx,transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-1}),s*(x+t+.0004),0,0);f.castShadow=false;x+=t}
   cyl(mv,yel,.036,.03,'x',s*(x+.018),0,0,32);if(!G.short)cyl(mv,blk,.0252,.004,'x',s*1.1,0,0,32)}}
 else if(kind==='tbar'){/* T-rúd: a rúd vége a talajon fordul, két párhuzamos fogantyú */const L=1.75;const pv=V3(...G.pivot);box(st,fr,.30,.03,.36,0,FY+.015,pv.z);box(st,fr,.09,.07,.10,0,FY+.055,pv.z);
  cyl(mv,chr,.0145,1.78,'z',0,-.055,-.44,28);cyl(mv,chr,.025,.34,'z',0,-.055,.42,36);cyl(mv,chr,.034,.02,'z',0,-.055,.26,36);for(let i=0;i<2;i++){const g=cyl(mv,blk,.17,.034,'z',0,-.055,.295+i*.038,64);cyl(mv,fr,.045,.036,'z',0,-.055,.295+i*.038,36)}cyl(mv,yel,.034,.02,'z',0,-.055,.365,32);
  for(const s of[-1,1])cyl(mv,blk,.0155,.15,'z',s*G.hx,0,0,28);for(const z of[-.075,.075]){box(mv,fr,2*G.hx+.02,.018,.018,0,0,z);box(mv,fr,.022,.06,.018,0,-.028,z)}}
 else{const H=V3(0,FY+G.hy,0),U=V3(0,Math.SQRT1_2,Math.SQRT1_2),N=V3(0,-Math.SQRT1_2,Math.SQRT1_2),at=(s,n,x)=>H.clone().addScaledVector(U,s).addScaledVector(N,n).setX(x),a=G.ba*Math.PI/180;
  /* háttámla, ülés */
  const bk=pad(st,.40,.92,.08);const ax=V3(0,Math.sin(a),-Math.cos(a)),nb=V3(0,-Math.cos(a),-Math.sin(a));bk.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(1,0,0),nb.clone().negate(),V3().crossVectors(V3(1,0,0),nb.clone().negate())));bk.position.copy(H).addScaledVector(ax,.45).addScaledVector(nb,G.back-.004);
  const se=pad(st,.40,.27,.07);se.position.set(0,FY+G.seat,.035);se.rotation.x=-.10;
  const b0=H.clone().addScaledVector(nb,G.back+.10),bT=b0.clone().addScaledVector(ax,.80);beam(st,fr,b0.clone().addScaledVector(ax,.05),bT,.06);beam(st,fr,bT.clone().addScaledVector(ax,-.12),V3(0,FY+.03,bT.z+.02),.055);beam(st,fr,V3(0,FY+G.seat-.09,.02),V3(0,FY+.03,.02),.06);
  /* sínek és tartóoszlopok */
  const X0=.40,s1=G.s0+.42,e0=at(.30,.17,0),e1=at(s1,.17,0);
  for(const x of[-X0,X0]){const p0=e0.clone().setX(x),p1=e1.clone().setX(x);const c=cyl(st,chr,.020,p0.distanceTo(p1),'y',0,0,0);c.position.copy(p0).lerp(p1,.5);c.quaternion.setFromUnitVectors(V3(0,1,0),U);
   beam(st,fr,p1.clone(),V3(x,FY+.03,p1.z),.06);beam(st,fr,V3(x,FY+.03,bT.z),V3(x,FY+.03,p1.z+.05),.06)}
  {const m=at(.62,.23,0);beam(st,fr,m,V3(0,FY+.03,m.z),.07);box(st,fr,2*X0,.05,.05,0,m.y,m.z);box(st,fr,2*X0,.05,.05,0,e0.y,e0.z);beam(st,fr,e0,m,.05);box(st,fr,.07,.06,m.z-bT.z,0,FY+.03,(m.z+bT.z)/2)}for(const z of[bT.z+.02,e1.z])box(st,fr,2*X0+.06,.05,.06,0,FY+.03,z);box(st,fr,2*X0+.06,.06,.06,0,e1.y,e1.z);
  /* kapaszkodó */
  const hx=V3(...G.hax).normalize();for(const s of[-1,1]){const h=V3(s*G.hand[0],G.hand[1],G.hand[2]),c=cyl(st,blk,.0155,.15,'y',0,0,0);c.position.copy(h);c.quaternion.setFromUnitVectors(V3(0,1,0),V3(0,hx.y,hx.z));const f=h.clone().addScaledVector(hx,-.075);beam(st,fr,f,V3(f.x,FY+.05,f.z),.03);box(st,fr,.12,.04,.05,s*(G.hand[0]+.05),FY+.03,f.z)}
  /* szán: y a tolás iránya, a talplemez felülete y=0 */
  const pl=pad(mv,.66,.50,.035);pl.rotation.x=Math.PI;pl.material=blk;pl.position.set(0,0,-.01);for(let i=-3;i<4;i++)box(mv,fr,.58,.003,.008,0,-.0005,i*.065-.01);
  box(mv,fr,.06,.05,.40,-.2,.06,.02);box(mv,fr,.06,.05,.40,.2,.06,.02);box(mv,fr,2*X0+.02,.06,.06,0,.10,.15);
  for(const s of[-1,1]){const c=cyl(mv,dk,.034,.14,'y',s*X0,.10,.17);cyl(mv,chr,.024,.20,'x',s*(X0+.12),.16,.06);box(mv,fr,.05,.06,.16,s*X0,.13,.11);for(let i=0;i<3;i++){cyl(mv,blk,.19,.030,'x',s*(X0+.075+i*.034),.16,.06,64);cyl(mv,fr,.045,.032,'x',s*(X0+.075+i*.034),.16,.06,40)}cyl(mv,yel,.032,.018,'x',s*(X0+.175),.16,.06,32)}}
 st.visible=false;scene.add(st);chest.add(mv);return{st,mv,upd}}
const kbHalo=makeBell();let kb=kbHalo,db2=null,seat=null;
/* az eszközök egyszer készülnek el, az azonos méretűeket több gyakorlat közösen használja */
const kit={},tool=(k,f)=>kit[k]||(kit[k]=f());

/* padló + a harang útja */
const floor=new THREE.Mesh(new THREE.CircleGeometry(1.5,64),new THREE.ShadowMaterial({opacity:.28}));floor.rotation.x=-Math.PI/2;floor.position.y=-.818;floor.receiveShadow=true;scene.add(floor);
const NF=an.frames,NB=an.names.length+1;
const data=Object.fromEntries(Object.entries(an.d).map(([k,v])=>[k,Float32Array.from(v,x=>x/1e4)]));
function ring(d){const pts=[];for(let i=0;i<NF;i++){const o=(i*NB+NB-1)*7;pts.push(new THREE.Vector3(d[o]-hc[0],d[o+1]-hc[1],d[o+2]-hc[2]))}
 return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),160,.0028,8,true),new THREE.MeshBasicMaterial({transparent:true,opacity:.6}))}
const ringOk=ring(data.ok),ringW=ring(data.wide);chest.add(ringOk,ringW);

/* állás: csípőszéles terpesz, puha térd */
const E=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x*D,y*D,z*D));
const KN=2,AD=0;
function haloStance(){fig.bones.forEach((b,i)=>{b.position.copy(REST[i])});for(const b of fig.bones)if(!b.name.startsWith('finger'))b.quaternion.identity();
 for(const[s,g]of[['L',1],['R',-1]]){B('upperleg01.'+s).quaternion.copy(E(-KN,0,-g*AD));B('lowerleg01.'+s).quaternion.copy(E(2*KN,0,0))}}
haloStance();
const footQ={L:E(-KN,0,0),R:E(-KN,0,0)};
fig.group.updateMatrixWorld(true);
const v=new THREE.Vector3();B('foot.L').getWorldPosition(v);const drop=H('foot.L')[1]-v.y,ankZ=H('foot.L')[2]-v.z;
const rootH=H('root');

/* ---- póz: φ = a harang szöge a fej körül (0 elöl, 90° a bal fülnél, 180° hátul) ---- */
const w={wide:0,arch:0,lean:0},goal={wide:0,arch:0,lean:0};let haloHand=null,haloShape=null,ex='halo',cur=MOT.halo,clip=null;const store={};let phi=0,time=0;
const pa=new THREE.Vector3(),pb=new THREE.Vector3(),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),qc=new THREE.Quaternion();
function key(d,b,f,p,q){const i=Math.floor(f)%NF,j=(i+1)%NF,t=f-Math.floor(f),a=(i*NB+b)*7,c=(j*NB+b)*7;
 p.set(d[a]+(d[c]-d[a])*t,d[a+1]+(d[c+1]-d[a+1])*t,d[a+2]+(d[c+2]-d[a+2])*t);q.fromArray(d,a+3).normalize();qc.fromArray(d,c+3).normalize();q.slerp(qc,t)}
const wq=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),Zx=new THREE.Vector3(0,0,1);
/* klipből: csontonként helyi hely + forgás, a hibás változatok a helyesbe keverve */
const p1=new THREE.Vector3(),p2=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion();
/* köbös átmenet a kulcshelyzetek között: a sebesség sem törik meg */
const sv=new Float32Array(7);
function samp(d,n,F,b,f,p,q){const i=Math.floor(f)%F,t=f-Math.floor(f),A=((i+F-1)%F*n+b)*7,Bq=(i*n+b)*7,C=((i+1)%F*n+b)*7,G=((i+2)%F*n+b)*7,t2=t*t,t3=t2*t;
 const sg=(x,y)=>d[x+3]*d[y+3]+d[x+4]*d[y+4]+d[x+5]*d[y+5]+d[x+6]*d[y+6]<0?-1:1,sA=sg(A,Bq),sC=sg(C,Bq),sG=sg(G,C)*sC;
 for(let k=0;k<7;k++){const r=k>2,y0=d[A+k]*(r?sA:1),y1=d[Bq+k],y2=d[C+k]*(r?sC:1),y3=d[G+k]*(r?sG:1);sv[k]=y1+.5*(t*(y2-y0)+t2*(2*y0-5*y1+4*y2-y3)+t3*(3*y1-y0-3*y2+y3))}
 p.set(sv[0],sv[1],sv[2]);q.set(sv[3],sv[4],sv[5],sv[6]).normalize()}
function clipPose(){const{names,frames:F}=clip,n=names.length,f=((phi/TAU)%1+1)%1*F;
 for(let b=0;b<n;b++){samp(clip.d.ok,n,F,b,f,p1,q1);let acc=1;for(const k in clip.d){if(k==='ok'||!(w[k]>.001))continue;samp(clip.d[k],n,F,b,f,p2,q2);acc+=0;p1.lerp(p2,w[k]);q1.slerp(q2,w[k])}
  const o=names[b]==='BELL'?kb:names[b]==='BELL2'?db2:B(names[b]);if(names[b].startsWith('BELL'))p1.set(p1.x-hc[0],p1.y-hc[1],p1.z-hc[2]);else if(clip.arm[b])p1.set(p1.x-hc[0],p1.y-hc[1],p1.z-hc[2]);o.position.copy(p1);o.quaternion.copy(q1)}
 if(clip.gym){fig.group.updateWorldMatrix(true,false);chest.updateWorldMatrix(true,true);clip.gym.upd()}
 if(clip.gym&&!clip.gym.on){const g=clip.gym,o=phi,W0={...w};g.on=1;for(const k in w)w[k]=0;for(let i=0;i<24;i++){phi=i/24*TAU;clipPose()}if(g.cal)g.cal();phi=o;Object.assign(w,W0);return clipPose()}
 setHands(clip.hand,f,F);setShape(clip.shape,f,F);
 body.rotation.set(0,0,0);body.position.set(0,0,0)}
function pose(){if(clip)return clipPose();if(haloHand)setHands(haloHand,0,1);
 const f=((phi/TAU)%1+1)%1*NF;setShape(haloShape,f,NF);const s=Math.sin(phi),bk=(1-Math.cos(phi))/2;
 for(let b=0;b<NB;b++){key(data.ok,b,f,pa,qa);if(w.wide>.001){key(data.wide,b,f,pb,qb);pa.lerp(pb,w.wide);qa.slerp(qb,w.wide)}
  const o=b<NB-1?B(an.names[b]):kb;o.position.set(pa.x-hc[0],pa.y-hc[1],pa.z-hc[2]);o.quaternion.copy(qa);if(b===NB-1)bell.copy(pa)}
 /* törzs: helyesen mozdulatlan, csak a légzés; a hibáknál homorít vagy a haranggal dől */
 const br=Math.sin(time*1.5)*.35,ar=w.arch*bk*bk*25,le=w.lean*s*17;
 for(const[n,k]of[['spine05',.30],['spine04',.32],['spine03',.23],['spine02',.15]])B(n).quaternion.copy(E(-(ar+br)*k,le*.25*k,-le*k));
 for(const n of['neck01','neck02','neck03'])B(n).quaternion.copy(E((ar*.62+br)/3,0,le*.55/3));
 /* egyensúly: a test súlypontja a haranggal ellentétesen tolódik, hogy a közös súlypont a talp fölött maradjon (8 kg / ~78 kg) */
 const rz=(bell.x*.10/.95)+w.lean*s*-.018,rx=-(bell.z*.10/.95)+.012+w.arch*bk*.050;
 body.rotation.set(rx,0,rz);body.position.set(-.818*Math.sin(-rz)*-1,0,0);
 body.position.set(-Math.sin(rz)*.818,-.818+.818*Math.cos(rz)*Math.cos(rx),Math.sin(rx)*.818);
 B('root').position.set(rootH[0],rootH[1]+drop,rootH[2]+ankZ);
 for(const[sd,g]of[['L',1],['R',-1]])B('foot.'+sd).quaternion.copy(E(-rx/D,0,-rz/D)).multiply(footQ[sd]).multiply(E(0,0,g*AD));
}
const bell=new THREE.Vector3();

/* ---- kamera ---- */
const cam=new THREE.PerspectiveCamera(27,1,.1,20);
const VH={front:[0,.06],q:[.62,.12],side:[Math.PI/2,.05],back:[Math.PI,.12],top:[.001,1.25]};let V=VH;
let yaw=.62,pit=.12,zoom=1,full=0,T={yaw:.62,pit:.12,zoom:1,full:0};
/* Pt: ennyi képpontot takar felül a cím és a fülsor; a figura az alatta lévő részbe illeszkedik, a háttér végigfut mögöttük */
let W=0,Hh=0,Pt=0;
function size(){const r=cv.getBoundingClientRect();if(!r.width)return;W=r.width;Hh=r.height;ren.setPixelRatio(Math.min(2,devicePixelRatio||1));ren.setSize(W,Hh,false);Pt=Math.min(Hh*.45,cb.pad?cb.pad():0);cam.aspect=W/(Hh-Pt);cam.setViewOffset(W,Hh-Pt,0,-Pt,W,Hh);cam.updateProjectionMatrix();dirty=1}
let dirty=1;
function camera(){if(clip){const c=cur.cam,s=Math.abs(Math.sin(yaw)),wd=c.w[0]*(1-s)+c.w[1]*s,d=Math.max(c.h/2/Math.tan(13.5*D),wd/2/Math.tan(13.5*D)/cam.aspect)*zoom+.15;cam.position.set((c.x||0)+d*Math.sin(yaw)*Math.cos(pit),c.y+d*Math.sin(pit),c.z+d*Math.cos(yaw)*Math.cos(pit));cam.lookAt(c.x||0,c.y,c.z);return}
 const c=full,span=1.22*(1-c)+2.0*c,ty=.50*(1-c)+.08*c;const wide=.98,d=Math.max(span/2/Math.tan(13.5*D),wide/2/Math.tan(13.5*D)/cam.aspect)*zoom+.15;
 cam.position.set(d*Math.sin(yaw)*Math.cos(pit),ty+d*Math.sin(pit),d*Math.cos(yaw)*Math.cos(pit));cam.lookAt(0,ty,0)}


/* ---- lejátszás ---- */
let mode='ok',playing=true,vel=0,slow=false,last=0,run=false,raf=0,cb={};let cueK='';
const cOk=new THREE.Color(),cBad=new THREE.Color(0xe11d48);
const phaseU=()=>((phi/TAU)%1+1)%1;
function cue(){const u=phaseU(),i=cur.phase(u),k=ex+mode+i;if(k!==cueK){cueK=k;cb.cue&&cb.cue(mode,i)}cb.pos&&cb.pos(u)}
function frame(now){if(!run)return;if(!cv.isConnected||!cb.alive()){run=false;return}raf=requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000||0);last=now;if(document.hidden)return;
 const tv=playing?TAU/(slow?cur.slow:cur.T):0;vel+=(tv-vel)*Math.min(1,dt*7);if(Math.abs(vel)>1e-3){phi+=vel*dt;dirty=1}
 if(playing){time+=dt;dirty=1}
 for(const k in w){const d=goal[k]-w[k];if(Math.abs(d)>.001){w[k]+=d*Math.min(1,dt*5);dirty=1}else w[k]=goal[k]}
 const e=Math.min(1,dt*8);for(const[a,b]of[[yaw,T.yaw],[pit,T.pit],[zoom,T.zoom]])if(Math.abs(a-b)>.0005)dirty=1;
 yaw+=(T.yaw-yaw)*e;pit+=(T.pit-pit)*e;zoom+=(T.zoom-zoom)*e;
 if(!dirty)return;dirty=0;draw()}
function draw(){pose();chestM();fig.muscles();camera();cue();cOk.set(isDark()?0xffffff:0x1c1c1e);ringOk.visible=!clip&&w.wide<.5;ringW.visible=!clip&&!ringOk.visible;if(clip&&clip.rings)for(const k in clip.rings){const m=clip.rings[k];m.visible=k===mode||k===mode+'2';m.material.color=mode==='ok'?cOk:cBad}
 ringOk.material.color=mode==='ok'?cOk:cBad;ringW.material.color=cBad;ren.render(scene,cam)}
/* ---- forgatás, nagyítás ---- */
const ptr=new Map();let p0=0,z0=1;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size===2){const[a,b]=[...ptr.values()];p0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=T.zoom}});
cv.addEventListener('pointermove',e=>{const o=ptr.get(e.pointerId);if(!o)return;if(ptr.size===1){const dx=e.clientX-o[0],dy=e.clientY-o[1];T.yaw-=dx*.009;T.pit=Math.max(-.15,Math.min(1.4,T.pit+dy*.007));yaw=T.yaw;pit=T.pit;dirty=1}
 ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size===2&&p0){const[a,b]=[...ptr.values()];T.zoom=Math.max(.5,Math.min(1.8,z0*p0/Math.hypot(a[0]-b[0],a[1]-b[1])))}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{ptr.delete(e.pointerId);if(ptr.size<2)p0=0});
cv.addEventListener('wheel',e=>{e.preventDefault();T.zoom=Math.max(.5,Math.min(1.8,T.zoom*(1+e.deltaY*.001)))},{passive:false});
cv.addEventListener('keydown',e=>{const k={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];if(k){e.preventDefault();T.yaw+=k[0];T.pit=Math.max(-.15,Math.min(1.4,T.pit+k[1]))}});
new ResizeObserver(size).observe(cv);
haloShape=readShape(haloJ);haloHand=readHand(haloJ);
/* ---- gyakorlat ---- */
/* a több gyakorlatnál azonos kézformák külön fájlban vannak (g-….json), a klipben csak a nevük szerepel */
const grips={},grip=n=>grips[n]||(grips[n]=getJ(base+n+'.json').then(g=>({p:new Int16Array(u8(g.p).buffer),n:new Int8Array(u8(g.n).buffer)})).catch(e=>{delete grips[n];throw e}));
const getClip=async k=>{if(store[k])return store[k];const j=await getJ(base+k+'.json');for(const n in j.hand.g)for(const s in j.hand.g[n])j.hand.g[n][s]=await grip(j.hand.g[n][s]);j.d={};for(const m in j.clips)j.d[m]=Float32Array.from(new Int16Array(u8(j.clips[m]).buffer),x=>x/1e4);j.shape=readShape(j);
 j.arm=j.names.map(n=>an.names.includes(n));if(j.path){j.rings={};for(const m in j.path){const t=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(j.path[m].map(p=>new THREE.Vector3(...p)),true),160,.0035,8,true),new THREE.MeshBasicMaterial({transparent:true,opacity:.6}));t.visible=false;scene.add(t);j.rings[m]=t}}return store[k]=j};
const setMode=m=>{mode=m;for(const k in goal)goal[k]=k===m?1:0;dirty=1};
return{
 /* host: ide kerül a vászon; o: {alive, cue(mód,szakasz), pos(0–1)} */
 async show(host,k,o){const c=k==='halo'?null:await getClip(k);if(!o.alive()||!host.isConnected)return false;
  if(clip&&clip.rings)for(const m in clip.rings)clip.rings[m].visible=false;
  ex=k;cur=MOT[k];clip=c;for(const m in w){delete w[m];delete goal[m]}for(const m of cur.errors)w[m]=goal[m]=0;
  for(const o of[kb,db2,seat])if(o)o.visible=false;db2=seat=null;fig.own(clip&&clip.own||null);
  if(!clip){kb=kbHalo;haloStance()}
  else if(clip.geo){const g=clip.gym=tool(JSON.stringify([clip.prop,clip.geo,clip.bench]),()=>{const g=makeGym(clip.prop,clip.geo);if(clip.bench){const q=makeBench(clip.bench);q.visible=true;g.st.add(q)}return g});kb=g.mv;db2=g.mv2||null;seat=g.st}
  else{const b=JSON.stringify(clip.bell);kb=clip.prop==='db'?tool('db'+b,()=>makeDumbbell(clip.bell)):clip.prop==='none'?tool('none',()=>{const g=new THREE.Group();chest.add(g);return g}):tool('kb',makeBell);
   if(clip.names.includes('BELL2'))db2=clip.prop==='kb'?tool('kb2',makeBell):tool('db2'+b,()=>makeDumbbell(clip.bell));if(clip.bench)seat=tool('pad'+JSON.stringify(clip.bench),()=>makeBench(clip.bench))}
  for(const o of[kb,db2,seat])if(o)o.visible=true;V=clip?{...VH,...cur.views}:VH;phi=0;vel=0;cueK='';cb=o;setMode('ok');zoom=T.zoom=1;yaw=T.yaw=V[cur.view][0];pit=T.pit=V[cur.view][1];
  playing=true;slow=!!o.slow;host.prepend(cv);cv.setAttribute('aria-label',o.label||'');size();dirty=1;cancelAnimationFrame(raf);run=true;last=0;raf=requestAnimationFrame(frame);return true},
 mode:setMode,play:p=>{playing=p},slow:v=>{slow=v},seek:u=>{playing=false;vel=0;phi=u*TAU;dirty=1},
 snap:(u,m)=>{playing=false;vel=0;phi=u*TAU;setMode(m||'ok');for(const k in goal)w[k]=goal[k];draw()}
}}
/* minden letölthető fájl neve: mozgások és közös kézformák */
export const clips=()=>[...GRIPS,...Object.keys(MOT).filter(k=>k!=='halo')];
