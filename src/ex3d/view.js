/* Forgatható 3D gyakorlatbemutató az apphoz. Egyetlen vászon és megjelenítő van: a gyakorlatlap megnyitásakor kerül a helyére, bezáráskor megáll.
   A fájlokat (modell, kézformák, mozgások) csak az első megnyitáskor tölti le, utána a service worker tárolja. */
import * as THREE from 'three';
import {buildFigure,lights} from './figure.js';
import {MOT} from './motions.js';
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
const kbHalo=makeBell();let kbBig=null,kb=kbHalo;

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
  const o=names[b]==='BELL'?kb:B(names[b]);if(names[b]==='BELL')p1.set(p1.x-hc[0],p1.y-hc[1],p1.z-hc[2]);else if(clip.arm[b])p1.set(p1.x-hc[0],p1.y-hc[1],p1.z-hc[2]);o.position.copy(p1);o.quaternion.copy(q1)}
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
function draw(){pose();chestM();fig.muscles();camera();cue();cOk.set(isDark()?0xffffff:0x1c1c1e);ringOk.visible=!clip&&w.wide<.5;ringW.visible=!clip&&!ringOk.visible;if(clip&&clip.rings)for(const k in clip.rings){const m=clip.rings[k];m.visible=k===mode;m.material.color=mode==='ok'?cOk:cBad}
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
const getClip=async k=>{if(store[k])return store[k];const j=await getJ(base+k+'.json');j.d={};for(const m in j.clips)j.d[m]=Float32Array.from(new Int16Array(u8(j.clips[m]).buffer),x=>x/1e4);readHand(j.hand);j.shape=readShape(j);
 j.arm=j.names.map(n=>an.names.includes(n));if(j.path){j.rings={};for(const m in j.path){const t=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(j.path[m].map(p=>new THREE.Vector3(...p)),true),160,.0035,8,true),new THREE.MeshBasicMaterial({transparent:true,opacity:.6}));t.visible=false;scene.add(t);j.rings[m]=t}}return store[k]=j};
const setMode=m=>{mode=m;for(const k in goal)goal[k]=k===m?1:0;dirty=1};
return{
 /* host: ide kerül a vászon; o: {alive, cue(mód,szakasz), pos(0–1)} */
 async show(host,k,o){const c=k==='halo'?null:await getClip(k);if(!o.alive()||!host.isConnected)return false;
  if(clip&&clip.rings)for(const m in clip.rings)clip.rings[m].visible=false;
  ex=k;cur=MOT[k];clip=c;for(const m in w){delete w[m];delete goal[m]}for(const m of cur.errors)w[m]=goal[m]=0;
  if(clip){if(kbBig)kbBig.visible=false;kbBig=kbBig||makeBell();kb=kbBig}else{kb=kbHalo;haloStance()}
  kbHalo.visible=kb===kbHalo;if(kbBig)kbBig.visible=kb===kbBig;V=clip?{...VH,...cur.views}:VH;phi=0;vel=0;cueK='';cb=o;setMode('ok');zoom=T.zoom=1;yaw=T.yaw=V[cur.view][0];pit=T.pit=V[cur.view][1];
  playing=true;slow=!!o.slow;host.prepend(cv);cv.setAttribute('aria-label',o.label||'');size();dirty=1;cancelAnimationFrame(raf);run=true;last=0;raf=requestAnimationFrame(frame);return true},
 mode:setMode,play:p=>{playing=p},slow:v=>{slow=v},seek:u=>{playing=false;vel=0;phi=u*TAU;dirty=1},
 snap:(u,m)=>{playing=false;vel=0;phi=u*TAU;setMode(m||'ok');for(const k in goal)w[k]=goal[k];draw()}
}}
export const clips=()=>Object.keys(MOT).filter(k=>k!=='halo');
