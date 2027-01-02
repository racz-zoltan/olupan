import * as THREE from 'three';
const NOISE=`
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
/* Vállalak: rugalmas testmodellből számolt alakjavítás (arm.json). A csontok szerinti alakhoz a mellkas terében adódik hozzá K alak súlyozott összege;
   a súlyokat minden mozgás a saját fájljában hozza (sh), kockánként és oldalanként. pid: a pont sorszáma a táblában (0: nem érintett). */
const PSD=k=>`attribute float pid;uniform sampler2D psT;uniform mat3 psM;uniform vec4 psL[${k}];uniform vec4 psR[${k}];
vec3 psAdd(int o){vec3 d=vec3(0.);int b=(int(pid+.5)-1)*${8*k}+o,w=textureSize(psT,0).x;for(int k=0;k<${k};k++){int i=b+4*k;vec4 c=position.x>0.?psL[k]:psR[k];
 d+=c.x*texelFetch(psT,ivec2(i%w,i/w),0).xyz+c.y*texelFetch(psT,ivec2((i+1)%w,(i+1)/w),0).xyz+c.z*texelFetch(psT,ivec2((i+2)%w,(i+2)/w),0).xyz+c.w*texelFetch(psT,ivec2((i+3)%w,(i+3)/w),0).xyz;}if(position.x<0.)d.x=-d.x;return psM*d;}
`;
/* Izomalakok (mu.json): csontokból és izmokból épített kar alakja könyökszög és alkarforgatás szerint, a bőrözött hely forgatott keretében. */
const MUS=k=>`attribute float mid;uniform sampler2D muT;uniform vec4 muL[${k}];uniform vec4 muR[${k}];
vec3 muAdd(int o){vec3 d=vec3(0.);int b=(int(mid+.5)-1)*${8*k}+o,w=textureSize(muT,0).x;for(int k=0;k<${k};k++){int i=b+4*k;vec4 c=position.x>0.?muL[k]:muR[k];
 d+=c.x*texelFetch(muT,ivec2(i%w,i/w),0).xyz+c.y*texelFetch(muT,ivec2((i+1)%w,(i+1)/w),0).xyz+c.z*texelFetch(muT,ivec2((i+2)%w,(i+2)/w),0).xyz+c.w*texelFetch(muT,ivec2((i+3)%w,(i+3)/w),0).xyz;}if(position.x<0.)d.x=-d.x;return dqRot(d);}
float muCav(){float d=0.;int b=(int(mid+.5)-1)*${8*k},w=textureSize(muT,0).x;for(int k=0;k<${k};k++){int i=b+4*k;vec4 c=position.x>0.?muL[k]:muR[k];d+=dot(c,vec4(texelFetch(muT,ivec2(i%w,i/w),0).w,texelFetch(muT,ivec2((i+1)%w,(i+1)/w),0).w,texelFetch(muT,ivec2((i+2)%w,(i+2)/w),0).w,texelFetch(muT,ivec2((i+3)%w,(i+3)/w),0).w));}return d;}
`;
/* A kar kettőskvaternió-bőrözése: a felemelt vagy elcsavart kar megtartja a vastagságát (a sima mátrixkeverés elvékonyítaná). */
const DQ=`attribute float dqm;
vec4 dqQ(mat4 m){vec3 a=normalize(m[0].xyz),b=normalize(m[1].xyz),c=normalize(m[2].xyz);float t=a.x+b.y+c.z;vec4 q;
 if(t>0.){float s=sqrt(t+1.)*2.;q=vec4(b.z-c.y,c.x-a.z,a.y-b.x,s*s*.25)/s;}
 else if(a.x>b.y&&a.x>c.z){float s=sqrt(1.+a.x-b.y-c.z)*2.;q=vec4(s*s*.25,b.x+a.y,c.x+a.z,b.z-c.y)/s;}
 else if(b.y>c.z){float s=sqrt(1.+b.y-a.x-c.z)*2.;q=vec4(b.x+a.y,s*s*.25,c.y+b.z,c.x-a.z)/s;}
 else{float s=sqrt(1.+c.z-a.x-b.y)*2.;q=vec4(c.x+a.z,c.y+b.z,s*s*.25,a.y-b.x)/s;}return normalize(q);}
vec4 dqR,dqD;
void dqAdd(mat4 m,float w,vec4 r){if(w<=0.)return;vec4 q=dqQ(m);if(dot(q,r)<0.)q=-q;vec3 t=m[3].xyz;dqR+=w*q;dqD+=w*.5*vec4(t*q.w+cross(t,q.xyz),-dot(t,q.xyz));}
void dqInit(mat4 a,mat4 b,mat4 c,mat4 d,vec4 w){dqR=vec4(0.);dqD=vec4(0.);vec4 r=dqQ(a);dqAdd(a,w.x,r);dqAdd(b,w.y,r);dqAdd(c,w.z,r);dqAdd(d,w.w,r);float l=length(dqR);dqR/=l;dqD/=l;}
vec3 dqRot(vec3 v){return v+2.*cross(dqR.xyz,cross(dqR.xyz,v)+dqR.w*v);}
vec3 dqPos(vec3 v){return dqRot(v)+2.*(dqR.w*dqD.xyz-dqD.w*dqR.xyz+cross(dqR.xyz,dqD.xyz));}
`;
const dqVert=(v,n,k,m)=>v.replace('#include <common>','#include <common>\n#ifdef USE_SKINNING\n'+DQ+PSD(k)+MUS(m)+'\n#endif')
 .replace('#include <skinnormal_vertex>',n?'vec3 dqN=objectNormal;\n#include <skinnormal_vertex>\nif(dqm>.002||mid>.5){dqInit(boneMatX,boneMatY,boneMatZ,boneMatW,skinWeight);objectNormal=normalize(mix(normalize(objectNormal),mat3(bindMatrixInverse)*dqRot(mat3(bindMatrix)*dqN),dqm));}\nif(mid>.5)objectNormal=normalize(objectNormal+muAdd('+4*m+'));\nif(pid>.5)objectNormal=normalize(normalize(objectNormal)+psAdd('+4*k+'));':'#include <skinnormal_vertex>')
 .replace('#include <skinning_vertex>','vec3 dqP=transformed;\n#include <skinning_vertex>\nif(dqm>.002||mid>.5){dqInit(boneMatX,boneMatY,boneMatZ,boneMatW,skinWeight);transformed=mix(transformed,(bindMatrixInverse*vec4(dqPos((bindMatrix*vec4(dqP,1.)).xyz),1.)).xyz,dqm);}\nif(mid>.5)transformed+=muAdd(0);\nif(pid>.5)transformed+=psAdd(0);');
/* olupan szóvédjegy (világos háttérre), viewBox -40 -769 3277 1016 */
const LOGO=[["#1C2128", "M292 11Q213 11 151.5 -22.5Q90 -56 54.0 -114.5Q18 -173 18 -246Q18 -319 53.5 -376.5Q89 -434 151.0 -467.5Q213 -501 291 -501Q369 -501 430.5 -467.5Q492 -434 528.0 -376.5Q564 -319 564 -246Q564 -173 528.5 -114.5Q493 -56 431.5 -22.5Q370 11 292 11ZM291 -144Q320 -144 341.5 -156.5Q363 -169 375.0 -192.0Q387 -215 387 -245Q387 -275 374.5 -297.5Q362 -320 341.0 -332.5Q320 -345 291 -345Q263 -345 241.0 -332.0Q219 -319 207.0 -296.5Q195 -274 195 -244Q195 -215 207.0 -192.0Q219 -169 241.0 -156.5Q263 -144 291 -144Z"], ["#1C2128", "M633 0V-729H807V0Z"], ["#00A86B", "M1133 11Q1064 11 1010.5 -16.5Q957 -44 926.5 -93.5Q896 -143 896 -206V-489H1070V-206Q1070 -186 1078.0 -171.0Q1086 -156 1100.0 -148.0Q1114 -140 1133 -140Q1161 -140 1178.5 -158.0Q1196 -176 1196 -206V-489H1370V-206Q1370 -142 1340.0 -93.0Q1310 -44 1256.5 -16.5Q1203 11 1133 11Z"], ["#1C2128", "M1750 10Q1703 10 1663 -7Q1645 -15 1629 -25V207H1459V-489H1633V-463Q1647 -473 1664 -481Q1703 -499 1750 -499Q1821 -499 1875.0 -466.5Q1929 -434 1959.5 -376.0Q1990 -318 1990 -244Q1990 -171 1959.5 -113.5Q1929 -56 1875.0 -23.0Q1821 10 1750 10ZM1717 -145Q1746 -145 1768.0 -158.0Q1790 -171 1802.0 -193.5Q1814 -216 1814.0 -245.0Q1814 -274 1802.0 -296.0Q1790 -318 1768.0 -331.0Q1746 -344 1718 -344Q1691 -344 1669.0 -331.5Q1647 -319 1635.0 -296.5Q1623 -274 1623.0 -245.0Q1623 -216 1635.0 -193.5Q1647 -171 1668.5 -158.0Q1690 -145 1717 -145Z"], ["#1C2128", "M2266 10Q2198 10 2145.0 -23.0Q2092 -56 2062.0 -113.5Q2032 -171 2032 -244Q2032 -318 2062.0 -376.0Q2092 -434 2145.0 -466.5Q2198 -499 2266 -499Q2312 -499 2350 -483Q2374 -472 2392 -457V-489H2563V0H2392V-33Q2374 -18 2350 -7Q2312 10 2266 10ZM2303 -145Q2346 -145 2372.5 -173.0Q2399 -201 2399 -245Q2399 -274 2387.0 -296.0Q2375 -318 2353.5 -331.0Q2332 -344 2304.0 -344.0Q2276 -344 2254.5 -331.0Q2233 -318 2220.5 -295.5Q2208 -273 2208 -245Q2208 -216 2220.0 -193.5Q2232 -171 2254.0 -158.0Q2276 -145 2303 -145Z"], ["#1C2128", "M2982 0V-276Q2982 -310 2962.0 -329.5Q2942 -349 2911 -349Q2890 -349 2873.5 -340.0Q2857 -331 2848.0 -315.0Q2839 -299 2839 -276V0H2665V-489H2839V-457Q2853 -467 2869 -476Q2914 -499 2972 -499Q3025 -499 3066.5 -474.5Q3108 -450 3132.0 -409.0Q3156 -368 3156 -316V0Z"]];
function logoTex(){const c=document.createElement('canvas');c.width=1536;c.height=512;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1536,512);const k=1440/3277;x.setTransform(k,0,0,k,48+40*k,33+769*k);for(const[f,d]of LOGO){x.fillStyle=f;x.fill(new Path2D(d))}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
/* az anyagok a nyugalmi testhelyzet koordinátáiból festenek, így a rajzolat együtt mozog a bőrrel */
const PAINT={
/* próbababa: egyszínű, matt szürke test; a szett az Olupan zöldje, a többi fekete-fehér */
skin:`vec3 r=vR;if(dot(vec3(abs(r.x),r.yz)-ARMA,ARMD)<.1465&&length((r-vec3(0.,.700,.012))*vec3(1.,1.05,.92))>.0975&&r.y>.084&&r.y<.68-.9*max(0.,r.z-.02))discard;diffuseColor.rgb=BODY*(1.+.10*max(vC,0.)+.60*min(vC,0.));paintR=.60-.05*vC;`,
head:`diffuseColor.rgb=BODY;paintR=.44;`,
neck:`diffuseColor.rgb=BODY;paintR=.60;`,
shirt:`vec3 r=vR;float nk=length((r-vec3(0.,.700,.012))*vec3(1.,1.05,.92));if(vA>.150||nk<.094||r.y<.080)discard;/*E*/float hem=max(smoothstep(.1375,.139,vA),smoothstep(.1065,.105,nk));hem=max(hem,smoothstep(.0935,.0925,r.y));vec3 c=vec3(.70)*(.96+.06*n3(r*vec3(900.)));c*=1.+.10*max(vC,0.)+.75*min(vC,0.);c*=1.-.13*hem;vec2 q=vec2(r.x/.215+.5,(r.y-.472)/.0717+.5);if(r.z>.04&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)c*=texture2D(logo,q).rgb;diffuseColor.rgb=c;paintR=.88;`,
shorts:`vec3 r=vR;if(r.y<-.215||r.y>.128)discard;/*F*/vec3 c=SHIRT;c*=.93+.10*n3(r*vec3(900.));float st=smoothstep(.0105,.0090,abs(r.z+.005))*step(.1,abs(r.x));c=mix(c,vec3(.80),st);c*=1.-.20*max(smoothstep(-.2020,-.2032,r.y),smoothstep(.1040,.1052,r.y));diffuseColor.rgb=c;paintR=.84;`,
shoe:`vec3 r=vR;if(r.y>-.716)discard;float so=smoothstep(-.803,-.806,r.y);vec3 c=mix(vec3(.030),vec3(.78),so);c=mix(c,vec3(.78),smoothstep(-.7435,-.7425,r.y));diffuseColor.rgb=c;paintR=.7;`};
export function buildFigure(hdr,buf,opt={}){
 const bones=hdr.bones.map(b=>{const o=new THREE.Bone();o.name=b.n;return o});
 hdr.bones.forEach((b,i)=>{const o=bones[i];if(b.p<0)o.position.set(...b.h);else{const q=hdr.bones[b.p].h;o.position.set(b.h[0]-q[0],b.h[1]-q[1],b.h[2]-q[2]);bones[b.p].add(o)}});
 const group=new THREE.Group();group.add(bones[0]);group.updateMatrixWorld(true);
 const skel=new THREE.Skeleton(bones),meshes={};
 const sh=opt.shirt||[0,.335,.130],bo=opt.body||[.235,.24,.248];
 const ua=new Set(hdr.bones.map((b,i)=>/^(upperarm|lowerarm|wrist|metacarpal|finger)/.test(b.n)?i:-1));
 /* vállalakok táblája: pontonként K hely- és K normáliseltérés */
 const u8=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)),V4=n=>({value:Array.from({length:n},()=>new THREE.Vector4())});
 const table=J=>{const K=J.K,ix={};let pn=0;for(const n in J.v){ix[n]=new Uint16Array(u8(J.v[n]).buffer);ix[n].o=pn;pn+=ix[n].length}
  const W=2048,p=new Int8Array(u8(J.p).buffer),q=new Int8Array(u8(J.q).buffer),Ht=Math.ceil(pn*2*K/W),D=new Float32Array(W*Ht*4),ca=J.a?new Int8Array(u8(J.a).buffer):null;for(let k=0;k<K;k++)for(let i=0;i<pn;i++){const a=3*(k*pn+i),b=4*(i*2*K+k),e=b+4*K,c=J.cs[k];for(let x=0;x<3;x++){D[b+x]=p[a+x]*c;D[e+x]=q[a+x]*c/J.ln}if(ca)D[b+3]=ca[k*pn+i]*J.ca[k]}
  const t=new THREE.DataTexture(D,W,Ht,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return{t,ix}};
 const AJ=opt.arm,MJ=opt.mu,PK=AJ.K/4,MK=MJ.K/4,TA=table(AJ),TM=table(MJ);
 const ps={psT:{value:TA.t},psM:{value:new THREE.Matrix3()},psL:V4(PK),psR:V4(PK),muT:{value:TM.t},muL:V4(MK),muR:V4(MK)};
 const idAt=(T,n,v)=>{const a=new Float32Array(v),x=T.ix[n];if(x)for(let i=0;i<x.length;i++)a[x[i]]=x.o+i+1;return new THREE.BufferAttribute(a,1)};
const armB=new Set(hdr.bones.map((b,i)=>/^(shoulder01|upperarm|lowerarm|wrist|metacarpal|finger)/.test(b.n)?i:-1));
 const F=n=>n.toFixed(5);const bh=n=>hdr.bones.find(b=>b.n===n).h,A=bh('upperarm01.L'),E=bh('lowerarm01.L');{const d=E.map((v,i)=>v-A[i]),l=Math.hypot(...d);opt={...opt,armA:A,armD:d.map(v=>v/l)}}
 for(const p of hdr.parts){const q=new Uint16Array(buf,p.o[0],p.v*3),P=new Float32Array(p.v*3);for(let i=0;i<q.length;i++)P[i]=q[i]/65535*2.4-1.2;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(buf,p.o[1],p.v*4),4));
  g.setAttribute('skinWeight',new THREE.BufferAttribute(new Uint8Array(buf,p.o[2],p.v*4),4,true));
  {const c=new Uint8Array(buf,p.o[4],p.v),q=new Float32Array(p.v);for(let i=0;i<p.v;i++){q[i]=c[i]/127.5-1;/* a hónalj nyugalmi redője felemelt karnál kisimul, ezért nem kap festett árnyékot */if(q[i]<0){const d=Math.hypot(Math.abs(P[3*i])-.168,(P[3*i+1]-.475)*.8,P[3*i+2]),f=Math.max(0,Math.min(1,(d-.055)/.05));q[i]*=f*f*(3-2*f)}}g.setAttribute('cav',new THREE.BufferAttribute(q,1))}
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf,p.o[3],p.t*3),1));g.computeVertexNormals();
  {const si=g.attributes.skinIndex.array,sw=g.attributes.skinWeight.array,dq=new Float32Array(p.v);
   const LA=Math.hypot(...E.map((v,i)=>v-A[i]));
   for(let i=0;i<p.v;i++){let w=0;for(let k=0;k<4;k++)if(armB.has(si[4*i+k]))w+=sw[4*i+k];w/=255;{const sg=P[3*i]<0?-1:1,tt=((P[3*i]*sg-A[0])*opt.armD[0]+(P[3*i+1]-A[1])*opt.armD[1]+(P[3*i+2]-A[2])*opt.armD[2]),h=Math.max(0,Math.min(1,(tt/LA-.74)/.2));dq[i]=w>.5?h*h*(3-2*h):0};}
   g.setAttribute('pid',idAt(TA,p.n,p.v));g.setAttribute('mid',idAt(TM,p.n,p.v));g.setAttribute('dqm',new THREE.BufferAttribute(dq,1));}
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.6,side:p.n==='skin'||p.n==='head'?THREE.FrontSide:THREE.DoubleSide});
  const code=PAINT[p.n].replace(/SHIRT/g,`vec3(${sh.map(F)})`).replace(/BODY/g,`vec3(${bo.map(F)})`)
   .replace(/ARMA/g,`vec3(${opt.armA.map(F)})`).replace(/ARMD/g,`vec3(${opt.armD.map(F)})`);
  const arm=p.n==='shirt';if(arm){const u=new Set(hdr.bones.map((b,i)=>/^(upperarm|lowerarm)/.test(b.n)?i:-1)),si=g.attributes.skinIndex.array,sw=g.attributes.skinWeight.array,q=new Float32Array(p.v);for(let i=0;i<p.v;i++){let w=0;for(let k=0;k<4;k++)if(u.has(si[4*i+k]))w+=sw[4*i+k];const x=Math.abs(P[3*i])-opt.armA[0],y=P[3*i+1]-opt.armA[1],z=P[3*i+2]-opt.armA[2];q[i]=w>110?x*opt.armD[0]+y*opt.armD[1]+z*opt.armD[2]:0}g.setAttribute('arm',new THREE.BufferAttribute(q,1))}
  const V1=arm?'attribute float arm;varying float vA;':'',V2=arm?'vA=arm;':'';
  const soft=code.replace(/if\([^;]*discard;\/\*E\*\//,'float ea=min(min(.150-vA,nk-.094),r.y-.080);ea=clamp(ea/fwidth(ea)+.5,0.,1.);if(ea<=.01)discard;diffuseColor.a=ea;').replace(/if\([^;]*discard;\/\*F\*\//,'float ea=min(r.y+.215,.128-r.y);ea=clamp(ea/fwidth(ea)+.5,0.,1.);if(ea<=.01)discard;diffuseColor.a=ea;');
  if(soft!==code){m.alphaToCoverage=true;m.blending=THREE.CustomBlending;m.blendSrc=THREE.OneFactor;m.blendDst=THREE.ZeroFactor;m.blendSrcAlpha=THREE.OneFactor;m.blendDstAlpha=THREE.OneFactor}
  m.onBeforeCompile=s=>{if(arm)s.uniforms.logo={value:logoTex()};Object.assign(s.uniforms,ps);s.vertexShader=dqVert(s.vertexShader,1,PK,MK).replace('#include <common>','#include <common>\nvarying vec3 vR;attribute float cav;varying float vC;'+V1).replace('#include <begin_vertex>','#include <begin_vertex>\nvR=position;vC=cav;\nif(mid>.5)vC=clamp(vC+muCav()*1.6,-1.,1.);'+V2);
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vR;varying float vC;float paintR;'+NOISE+(p.n==='shirt'?'uniform sampler2D logo;varying float vA;':'')).replace('#include <color_fragment>',soft).replace('#include <roughnessmap_fragment>','float roughnessFactor=paintR;')
   +'';};
  m.customProgramCacheKey=()=>p.n+(opt.key||'');
  const me=new THREE.SkinnedMesh(g,m);
  /* a ruha szélét a festő vágja; az árnyéknak is ugyanazt a vágást kell követnie */
  const cut=/if\(.*?discard;/.exec(code);{const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});const pre=cut?code.slice(0,cut.index)+cut[0]:'';
   dm.onBeforeCompile=s=>{Object.assign(s.uniforms,ps);s.vertexShader=dqVert(s.vertexShader,0,PK,MK).replace('#include <common>','#include <common>\nvarying vec3 vR;'+V1).replace('#include <begin_vertex>','#include <begin_vertex>\nvR=position;'+V2);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vR;'+(arm?'varying float vA;':'')).replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+pre)};
   dm.customProgramCacheKey=()=>'d'+p.n;me.customDepthMaterial=dm}me.castShadow=true;me.receiveShadow=true;me.frustumCulled=false;me.bind(skel,new THREE.Matrix4());group.add(me);meshes[p.n]=me}
 /* könyökszög és alkarforgatás a csontokból, majd a rácsból köztes érték */
 const bi_=n=>bones[hdr.bones.findIndex(b=>b.n===n)],v0=(a,b)=>new THREE.Vector3(...bh(b)).sub(new THREE.Vector3(...bh(a))).normalize(),F0=v0('lowerarm01.L','wrist.L'),TH0=Math.acos(v0('upperarm01.L','lowerarm01.L').dot(F0)),R2D=180/Math.PI,ta=new THREE.Vector3(),tb=new THREE.Vector3(),tq=new THREE.Quaternion();
 const cell=(g,x)=>{let i=0;while(i<g.length-2&&x>g[i+1])i++;const t=Math.max(0,Math.min(1,(x-g[i])/(g[i+1]-g[i])));return[i,t]};
 function muscles(){for(const[sd,sg]of[['L',1],['R',-1]]){const g=bi_('upperarm01.'+sd).position,e=bi_('lowerarm01.'+sd),w=bi_('wrist.'+sd).position,th=(ta.subVectors(e.position,g).angleTo(tb.subVectors(w,e.position))-TH0)*R2D;
  tq.copy(e.quaternion).invert().multiply(bi_('lowerarm02.'+sd).quaternion);const ph=2*Math.atan2((tq.x*F0.x+sg*(tq.y*F0.y+tq.z*F0.z)),Math.abs(tq.w))*Math.sign(tq.w||1)*R2D/.42;
  const n=MJ.ph.length,K=MJ.K,[i,s]=cell(MJ.th,th),[j,t]=cell(MJ.ph,ph),u=ps['mu'+sd].value,q=(a,b,k)=>MJ.w[((a*n)+b)*K+k];fig_[sd]=[th,ph];
  for(let k=0;k<K;k++)u[k>>2].setComponent(k&3,(q(i,j,k)*(1-s)+q(i+1,j,k)*s)*(1-t)+(q(i,j+1,k)*(1-s)+q(i+1,j+1,k)*s)*t)}}
 const fig_={};
 /* egy álló karú mozgás saját, pontosan kiszámolt vállalakja: a tábla első alakjának helyére kerül, null: vissza az eredetihez */
 let keep=null;const own=o=>{const D=TA.t.image.data,K=AJ.K;if(!o){if(!keep)return;for(let i=0;i<keep.length/6;i++){const b=i*8*K,e=b+4*K;for(let x=0;x<3;x++){D[b+x]=keep[6*i+x];D[e+x]=keep[6*i+3+x]}}keep=null;TA.t.needsUpdate=true;return}
  const p=new Int16Array(u8(o.p).buffer),q=new Int8Array(u8(o.q).buffer),m=p.length/3;own(null);keep=new Float32Array(6*m);for(let i=0;i<m;i++){const b=i*8*K,e=b+4*K;for(let x=0;x<3;x++){keep[6*i+x]=D[b+x];keep[6*i+3+x]=D[e+x];D[b+x]=p[3*i+x]/1e5;D[e+x]=q[3*i+x]/60}}TA.t.needsUpdate=true};
 return{own,group,bones,meshes,muscles,deb:fig_,ps,armK:AJ.K,index:Object.fromEntries(hdr.bones.map((b,i)=>[b.n,i]))}}
export function lights(scene,dark){
 scene.add(new THREE.HemisphereLight(0xffffff,0x8c8f94,dark?1.15:1.35));
 const k=new THREE.DirectionalLight(0xffffff,2.9);k.position.set(1.6,3.2,2.6);k.castShadow=true;k.shadow.mapSize.set(2048,2048);const c=k.shadow.camera;c.left=-1.1;c.right=1.1;c.top=1.3;c.bottom=-1.1;c.near=.5;c.far=8;k.shadow.bias=-.0004;k.shadow.normalBias=.012;k.shadow.radius=4;scene.add(k);
 const r=new THREE.DirectionalLight(0xffffff,1.5);r.position.set(-2.2,1.8,-2.4);scene.add(r);const f=new THREE.DirectionalLight(0xffffff,.55);f.position.set(-2.5,.8,2);scene.add(f)}
