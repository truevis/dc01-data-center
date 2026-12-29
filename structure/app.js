{
const $=i=>document.getElementById(i),css=v=>{const e=document.createElement('i');e.style.color=`var(--${v})`;document.body.append(e);const c=getComputedStyle(e).color;e.remove();return c};
const S={case:'south',fix:false,V:107,exp:'C',open:false,rack:2500,mag:5,play:true,cut:false,tour:true};
const CASES=[['weight','Weight'],['south','South wind'],['west','West wind'],['lift','Roof suction']];
const OPT={case:CASES,fixs:[[false,'Before'],[true,'Updated model']],rc:[[107,'Normal 107 mph'],[114,'High 114 mph'],[119,'Essential 119 mph']],exp:[['B','Built up'],['C','Open land']]};
const KEY={case:'case',fixs:'fix',rc:'V',exp:'exp'};
const nf=x=>Math.round(x).toLocaleString('en-US'),tone=d=>d>1.0001?'over':d>.85?'near':'ok',word={over:'Over limit',near:'Close',ok:'Within limit'};
let R;
/* the animated sequence: load, updated design?, seconds */
const TOUR=[['weight',false,6,'Weight, before'],['south',false,8,'South wind, before'],['lift',false,7,'Suction, before'],['fix',true,6,'What was added'],['south',true,8,'South wind, updated'],['lift',true,7,'Suction, updated'],['west',true,7,'West wind, updated']];
let step=0,ts=0;
const setStep=i=>{step=(i+TOUR.length)%TOUR.length;ts=0;S.case=TOUR[step][0];S.fix=TOUR[step][1]};

/* ---------- text and bars ---------- */
function text(){
  for(const id in OPT)$(id).innerHTML=OPT[id].map(([v,t],i)=>`<button data-k="${KEY[id]}" data-i="${i}" id="${id}${i}" aria-pressed="${S[KEY[id]]===v}">${t}</button>`).join('');
  $('open').checked=S.open;$('rack').value=S.rack;$('rackv').textContent=nf(S.rack)+' lb';$('mag').value=S.mag;$('magv').textContent=S.mag+'×';
  $('play').textContent=S.play?'Pause':'Play';$('tour').innerHTML=TOUR.map((t,i)=>`<button id="tour${i}" data-t="${i}" aria-pressed="${S.tour&&i==step}"><span>${t[3]}</span><i></i></button>`).join('');$('cut').setAttribute('aria-pressed',S.cut);
  const o={...S},a=DC01.run({...o,fix:false}),b=DC01.run({...o,fix:true}),over=r=>r.checks.filter(k=>k.dc>1.0001).length,g=(r,i)=>r.checks.find(k=>k.id==i);
  const amt=x=>x==Infinity?'None':x>=9.95?nf(x)+'×':nf(x*100)+'%',st=x=>x==Infinity?'Missing':word[tone(x)],nb=over(b);
  $('sum').textContent=`Before, ${over(a)} of ${a.checks.length} checks were over the limit. Now ${nb?nb+(nb==1?' is':' are'):'none are'}.`;
  const bar=(l,k)=>`<div class="ln" style="--c:var(--${tone(k.dc)})"><span>${l}</span><div class="bar" role="img" aria-label="${l}: ${k.dc==Infinity?'missing':nf(k.dc*100)+' percent of limit'}"><i style="width:${Math.min(100,k.dc*50)}%"></i><u></u></div><b>${amt(k.dc)}</b><em>${st(k.dc)}</em></div>`;
  $('rows').innerHTML=a.checks.map(k=>{const n=g(b,k.id),same=k.dem==n.dem&&k.cap==n.cap;return`<div class="row"><div><h3>${k.name}</h3><p class="dim">${k.why}</p></div><div>${bar('Before',k)}${bar('Now',n)}<small>${same?`Load ${k.dem}. Limit ${k.cap}.`:`Before: ${k.dem}, limit ${k.cap}.<br>Now: ${n.dem}, limit ${n.cap}.`}</small></div></div>`}).join('');
  $('storm').textContent=nb?'Overloaded with these settings even after the updates: '+b.checks.filter(k=>k.dc>1.0001).map(k=>k.name.toLowerCase()).join(', ')+'.':'';
  const z=R.zones;
  $('loads').innerHTML=[['Roof live load','20 psf, for people and maintenance'],
   ['Wind',`${S.V} mph gust, ${S.exp=='C'?'open land (Exposure C)':'built-up area (Exposure B)'}`],
   ['Wind on the long walls',`${nf(R.pN)} psf overall, ${R.HN.toFixed(1)} kip at the roof`],
   ['Wind on the end walls',`${nf(R.pE)} psf overall, ${R.HE.toFixed(1)} kip at the roof`],
   ['Roof suction',`${nf(-z.r1)} psf middle, ${nf(-z.r2)} edges, ${nf(-z.r3)} corners, on small areas`],
   ['Wall suction',`${nf(-z.w4)} psf, ${nf(-z.w5)} at the corners, on small areas`],
   ['Snow','Light in Austin. The 20 psf live load is assumed to control.'],
   ['Earthquake',`Lowest category (A). About ${R.seis.toFixed(1)} kip at the roof, far below wind.`],
   ['Rain',`${R.rain.toFixed(1)} in per hour for 15 minutes, about ${nf(R.flow)} gallons a minute off the roof. The 1 in 40 slope drains freely to the south, so ponding is unlikely while the gutter is clear.`]
  ].map(r=>`<tr><th scope="row">${r[0]}</th><td>${r[1]}</td></tr>`).join('');
  $('fixed').textContent=`Even with fully rigid bases the sway would be ${a.fixedBase.toFixed(1)} in, still ${(a.fixedBase/a.lim).toFixed(1)} times the limit.`;
  say()}
function say(){const m=Math.max(...R.drift),z=R.zones,j=Math.max(...R.joists.map(j=>j.defl));
  $('say').textContent={weight:`Roof loaded with 40 psf. Joists sag about ${j.toFixed(2)} in under the live load.`,
   south:`South wind, ${nf(R.pN)} psf on the long walls. The roof moves ${m<.1?m.toFixed(2):m.toFixed(1)} inches in a 10-year storm. The limit is ${R.lim.toFixed(2)} in.`,
   west:`West wind, ${nf(R.pE)} psf on the end walls. The braces in the two long walls hold the roof to about ${R.driftE.toFixed(2)} in of movement.`,
   lift:`Roof suction, up to ${nf(-z.r3)} psf at the corners. ${S.fix?`Bridging holds the joists straight, and the tie-downs carry up to ${Math.max(...R.tie).toFixed(1)} kip into the foundation, wind on the braces included.`:'The bottoms of the joists buckle sideways, and nothing ties the posts down. The buckling shape is illustrative.'}`,
   fix:'Added to the Revit model: three diagonal braces, three rows of joist bridging, framing around the large windows and wall vents, and tie-downs at every post.'}[S.case]}

/* ---------- 3D ---------- */
let gl=null;
function init3d(){
  if(!window.THREE)throw 0;const T=THREE,box=$('view'),rn=new T.WebGLRenderer({antialias:true,alpha:true});rn.setPixelRatio(Math.min(2,devicePixelRatio));box.prepend(rn.domElement);
  const sc=new T.Scene(),cam=new T.PerspectiveCamera(32,1,1,500),root=new T.Group();sc.add(root);root.position.set(-DC01.G.L/2,-6,DC01.G.B/2);
  sc.add(new T.HemisphereLight(0xffffff,0x8a8f94,.85));const sun=new T.DirectionalLight(0xffffff,.65);sun.position.set(-40,70,60);sc.add(sun);
  const mats={};for(const k of['joist','post','brace','open','slab','foot','deck','tie'])mats[k]=new T.MeshLambertMaterial();
  mats.beam=new T.MeshLambertMaterial();mats.rack=new T.MeshLambertMaterial();
  mats.wall=new T.MeshLambertMaterial({transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false});mats.glass=new T.MeshLambertMaterial({transparent:true,opacity:.35,depthWrite:false});
  mats.foot.transparent=mats.slab.transparent=true;mats.foot.opacity=.45;mats.slab.opacity=.6;mats.foot.depthWrite=mats.slab.depthWrite=false;mats.deck.transparent=true;mats.deck.opacity=.3;mats.deck.depthWrite=false;
  const items=[],add=(geo,mat,tag)=>{const m=new T.Mesh(geo,mats[mat]);m.userData={b:geo.attributes.position.array.slice(),tag,mat};m.frustumCulled=false;root.add(m);items.push(m);return m};
  const bx=([a,b,c,d,e,f],mat,tag)=>{const w=[d-a,f-c,e-b],s=w.map(v=>Math.max(1,Math.min(14,Math.round(v/2)))),g=new T.BoxGeometry(...w,...s);g.translate((a+d)/2,(c+f)/2,-(b+e)/2);return add(g,mat,tag)};
  const rod=(p,q,r,mat,tag)=>{const A=new T.Vector3(p[0],p[2],-p[1]),B=new T.Vector3(q[0],q[2],-q[1]),d=B.clone().sub(A),g=new T.BoxGeometry(r,d.length(),r,1,6,1);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())));g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);return add(g,mat,tag)};
  const {G,BAYS}=DC01,yS=.47,yN=23.12;
  const tie=(x,y,a,b)=>{bx([x-a,y-b,0,x+a,y+b,.09],'tie','new');for(const i of[-1,1])for(const j of b>.4?[-1,1]:[0])bx([x+i*.3-.05,y+j*.3-.05,-2.6,x+i*.3+.05,y+j*.3+.05,.2],'tie','new')};
  for(const w of GEO.walls){const g=new T.BufferGeometry(),p=new Float32Array(w.v.length);for(let i=0;i<w.v.length;i+=3){p[i]=w.v[i]/100;p[i+1]=w.v[i+2]/100;p[i+2]=-w.v[i+1]/100}
    g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(w.f);const h=g.toNonIndexed();h.computeVertexNormals();add(h,'wall','cut')}
  for(const b of GEO.glass)bx(b,'glass','cut');for(const b of GEO.door)bx(b,'wall','cut');
  const inner=b=>b[3]-b[0]<2?[62.95,b[1],b[2],63.2,b[4],b[5]]:b[1]<5?[b[0],.3,b[2],b[3],.55,b[5]]:[b[0],23.05,b[2],b[3],23.3,b[5]];
  for(const b0 of[...GEO.vent,...GEO.glass]){const b=inner(b0),ew=b[3]-b[0]<1,q=.12;
    const wB=b0[0]<1&&b0[3]<2,B=wB?[.3,b0[1],b0[2],.55,b0[4],b0[5]]:b,e=ew||wB;
    for(const s of[0,1])bx(e?[B[0],B[s?4:1]-q,0,B[3],B[s?4:1]+q,13.4]:[B[s?3:0]-q,B[1],0,B[s?3:0]+q,B[4],13.4],'open');
    for(const s of[2,5])bx(e?[B[0],B[1],B[s]-q,B[3],B[4],B[s]+q]:[B[0],B[1],B[s]-q,B[3],B[4],B[s]+q],'open')}
  for(const x of G.posts)for(const y of[yS,yN])bx([x-.245,y-.115,0,x+.245,y+.115,G.postTop],'post');
  const ib=(x,y0,y1)=>{for(const r of[[-.245,12.45,.245,12.49],[-.245,13.57,.245,13.61],[-.016,12.49,.016,13.57]])bx([x+r[0],y0,r[1],x+r[2],y1,r[3]],'beam','roof')};
  for(const[n,x]of G.roof){if(n[0]=='B')ib(x,.36,23.23);else{bx([x-.11,.74,13.5,x+.11,22.85,13.6],'joist','roof');bx([x-.11,2.6,12.45,x+.11,21,12.55],'joist','roof');
      for(let i=0;i<18;i++){const y=2.6+i*1.022;rod([x,y,i%2?13.5:12.5],[x,y+1.022,i%2?12.5:13.5],.06,'joist','roof')}rod([x,.8,13.5],[x,2.6,12.5],.07,'joist','roof');rod([x,22.8,13.5],[x,21,12.5],.07,'joist','roof')}}
  for(const y of[yS,yN])bx([1.43,y-.115,12.45,62.2,y+.115,13.61],'beam','roof');
  for(const b of GEO.trim)bx(b,'beam','roof');for(const b of GEO.hood)bx([b[0],b[1],15.6,b[3],b[4],b[5]],'rack','roof');for(const b of GEO.fan)bx(b,'rack','roof');
  for(const y of[yS,yN])rod(y==yS?[40.08,y,.7]:[40.08,y,.7],[45.15,y,11.9],.3,'brace');
  for(const x of G.frames)for(const s of[0,1])rod([x,s?22.85:.75,11.1],[x,s?21.2:2.4,12.5],.27,'post','old');
  for(const b of BAYS){rod([b.x,b.y0,.2],[b.x,b.y1,12.6],.36,'brace','new');for(const y of[b.y0,b.y1])if(Math.abs(y-yS)>.3&&Math.abs(y-yN)>.3)bx([b.x-.17,y-.17,0,b.x+.17,y+.17,12.45],'brace','new')}
  for(const y of[6.3,11.8,17.29])for(let i=0;i<G.roof.length-1;i++)rod([G.roof[i][1],y,12.5],[G.roof[i+1][1],y,12.5],.09,'brace','new');
  bx([-.4,-.4,14.4,64.1,23.95,14.6],'deck','roof');
  for(const x of G.posts)for(const y of[yS,yN])tie(x,y,.42,.34);for(const b of BAYS)for(const y of[b.y0,b.y1])if(Math.abs(y-yS)>.3&&Math.abs(y-yN)>.3)tie(b.x,y,.5,.5);
  bx([0,0,-.7,63.62,23.59,-.05],'slab');for(const b of[[0,0,63.62,1.5],[0,22.09,63.62,23.59],[0,1.5,1.5,22.09],[22.22,1.5,23.72,22.09],[62.12,1.5,63.62,22.09]])bx([b[0],b[1],-3,b[2],b[3],-1.17],'foot');
  for(const b of GEO.rack)bx([b[0]+.05,b[1],0,b[3]-.05,b[4],b[5]],'rack');
  const arrows=new T.Group();root.add(arrows);const am=new T.MeshBasicMaterial(),sh=new T.CylinderGeometry(.09,.09,1,6),hd=new T.ConeGeometry(.34,1,10);sh.translate(0,.5,0);
  const arrow=(p,d,len)=>{const g=new T.Group(),s=new T.Mesh(sh,am),h=new T.Mesh(hd,am),l=Math.max(.8,len);s.scale.y=l-.7;h.position.y=l-.5;g.add(s,h);g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(d[0],d[2],-d[1]));g.position.set(p[0]-d[0]*(d[3]?l:0),p[2]-d[2]*(d[3]?l:0),-(p[1]-d[1]*(d[3]?l:0)));arrows.add(g)};
  const NS=170,sg=new T.BufferGeometry(),sp=new Float32Array(NS*6);sg.setAttribute('position',new T.BufferAttribute(sp,3));const sm=new T.LineBasicMaterial({transparent:true,opacity:.55}),streak=new T.LineSegments(sg,sm);streak.frustumCulled=false;root.add(streak);
  const seed=Array.from({length:NS},(_,i)=>[(i*.618034)%1,(i*.754878)%1,(i*.569840)%1]),sm3=t=>t<=0?0:t>=1?1:t*t*(3-2*t),bump=(u,a,b)=>u<(a+b)/2?sm3((u-a+18)/18):1-sm3((u-b)/22);
  const wind=()=>{const we=S.case=='west',on=S.case=='south'||we||S.case=='lift';streak.visible=on;if(!on)return;const L=we?G.L:G.B,W=we?G.B:G.L,run=L+56;
    seed.forEach((q,i)=>{for(const e of[0,1]){const u=((q[0]*run+ph*9*(.8+.4*q[2]))%run)-26+e*3,c=-9+q[1]*(W+18),z0=.6+q[2]*21,h=bump(u,0,L),inside=c>-1&&c<W+1,z=inside?z0+h*Math.max(0,17.6-z0*.55):z0,o=i*6+e*3;sp[o]=we?u:c;sp[o+1]=z;sp[o+2]=-(we?c:u)}});sg.attributes.position.needsUpdate=true};
  const ND=90,dm=new T.MeshBasicMaterial(),dots=new T.InstancedMesh(new T.SphereGeometry(.3,10,8),dm,ND);dots.frustumCulled=false;root.add(dots);const M4=new T.Matrix4();
  const paths=()=>{const P=[],r=13.6,b=-2.4;
    if(S.case=='weight')for(const[n,x]of G.roof){const px=G.posts.reduce((a,p)=>Math.abs(p-x)<Math.abs(a-x)?p:a);for(const y of[yS,yN])P.push([[x,11.8,r],[x,y,r],[px,y,12.4],[px,y,b]])}
    if(S.case=='lift')for(const x of G.posts)for(const y of[yS,yN])P.push(S.fix?[[x,11.8,r],[x,y,r],[x,y,b]]:[[x,11.8,r],[x,y,r],[x,y,.2]]);
    if(S.case=='south')if(S.fix)for(const q of BAYS){P.push([[Math.min(q.x+9,61),1,r],[q.x,q.y1,r],[q.x,q.y0,.2],[q.x,q.y0,b]]);P.push([[Math.max(q.x-9,2),1,r],[q.x,q.y1,r],[q.x,q.y0,.2],[q.x,q.y0,b]])}else for(const x of G.frames)for(const y of[yS,yN])P.push([[Math.min(x+8,61),1,r],[x,y,r],[x,y,b]]);
    if(S.case=='west')for(const y of[yS,yN])for(const s of[1,24])P.push([[s,y,r],[45.15,y,12],[40,y,.4],[40,y,b]]);return P};
  const along=(p,t)=>{const l=p.slice(1).map((q,i)=>Math.hypot(q[0]-p[i][0],q[1]-p[i][1],q[2]-p[i][2]));let d=t*l.reduce((a,b)=>a+b);for(let i=0;i<l.length;i++){if(d<=l[i]){const k=d/l[i];return p[i].map((v,j)=>v+(p[i+1][j]-v)*k)}d-=l[i]}return p[p.length-1]};
  const flow=(g)=>{const P=paths();dots.visible=P.length>0;if(!P.length)return;for(let i=0;i<ND;i++){const p=P[i%P.length],n=Math.ceil(ND/P.length),t=(Math.floor(i/P.length)/n+ph*.09)%1,q=along(p,t),z=Math.max(0,q[2]),k=S.case=='south'?swayAt(q[0])*Math.min(1,z/13)*S.mag*g/12:0;M4.makeTranslation(q[0],q[2],-q[1]-k);dots.setMatrixAt(i,M4)}dots.instanceMatrix.needsUpdate=true};
  const swayAt=x=>{const f=G.frames,d=R.drift;return x<f[1]?d[0]+(d[1]-d[0])*Math.max(0,(x-f[0])/(f[1]-f[0])):d[1]+(d[2]-d[1])*Math.min(1,(x-f[1])/(f[2]-f[1]))};
  let az=-.62,el=.36,dist=88,t0=0,ph=0,vis=true;
  const paint=()=>{const D={};for(const c of R.checks)D[c.grp]=Math.max(D[c.grp]||0,c.dc);
    for(const k in D)if(mats[k])mats[k].color.set(css(tone(D[k])));const dark=getComputedStyle(document.documentElement).colorScheme=='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches);
    mats.beam.color.set(dark?0x8d979f:0x7b858d);mats.rack.color.set(dark?0x59636b:0xb3bbc1);mats.wall.color.set(dark?0xaab4bc:0x8c979f);mats.glass.color.set(0x7fb4d6);am.color.set(dark?0xf4f6f7:0x14181c);dm.color.set(dark?0xffffff:0x14181c);sm.color.set(dark?0xbfd3df:0x4a6a7c);
    for(const m of items){const g=m.userData.tag;m.visible=g=='old'?!S.fix:g=='new'?S.fix:g=='cut'?!S.cut:true}
    arrows.clear();const k=.16,q=R.qd,W=[4,12,20,28,36,44,52,60];
    if(S.case=='weight')for(const x of[4,14,24,34,44,54,61])for(const y of[4,12,20])arrow([x,y,14.8],[0,0,-1,1],40*k*.6);
    if(S.case=='south')for(const x of W)for(const z of[3.5,9.5]){arrow([x,-.3,z],[0,1,0,1],q*.85*.8*k*1.6);arrow([x,23.9,z],[0,1,0],q*.85*.5*k*1.6)}
    if(S.case=='west')for(const y of[3,9,15,21])for(const z of[3.5,9.5]){arrow([-.2,y,z],[1,0,0,1],q*.85*.8*k*1.6);arrow([63.9,y,z],[1,0,0],q*.85*.265*k*1.6)}
    if(S.case=='lift')for(const x of[2,9,18,27,36,45,54,61.5])for(const y of[2,11.8,21.6]){const e=x<9.3||x>54.3,f=y<9||y>14;arrow([x,y,14.8],[0,0,1],-(e&&f?(x<5||x>59?R.zones.r3:R.zones.r2):e||f?R.zones.r2:R.zones.r1)*k*.75)}
    frame(true)};
  const deform=g=>{const mg=S.mag*g/12,f=DC01.G.frames,H=13.03,d=R.drift,so=S.case=='south',we=S.case=='west',v=S.case=='weight'?-1:S.case=='lift'?1:0,amp=v?Math.max(...R.joists.map(j=>j.defl))*(v>0?Math.max(0,Math.max(...R.joists.map(j=>j.up))/130):1)*v*mg:0;
    const buck=v>0&&!S.fix?1.1*g:0;
    const sway=x=>x<f[1]?d[0]+(d[1]-d[0])*Math.max(0,(x-f[0])/(f[1]-f[0])):d[1]+(d[2]-d[1])*Math.min(1,(x-f[1])/(f[2]-f[1]));
    for(const m of items){if(!m.visible)continue;const u=m.userData,a=m.geometry.attributes.position,p=a.array,b=u.b;if(u.mat=='rack'&&u.tag!='roof'||u.mat=='slab'||u.mat=='foot')continue;
      for(let i=0;i<b.length;i+=3){const x=b[i],z=Math.max(0,b[i+1]),r=Math.min(1,z/H),s=1.5*r*r-.5*r*r*r;
        p[i]=b[i]+(we?R.driftE*r*mg:0)+(buck&&u.mat=='joist'?buck*Math.max(0,Math.min(1,(13.6-b[i+1])/1.1))*Math.sin(Math.PI*Math.min(1,Math.max(0,(-b[i+2]-yS)/22.65))):0);p[i+2]=b[i+2]-(so?sway(x)*(S.fix?r:s*.999)*mg:0);p[i+1]=b[i+1]+(u.tag=='roof'?amp*Math.sin(Math.PI*Math.min(1,Math.max(0,(-b[i+2]-yS)/22.65))):0)}
      a.needsUpdate=true}arrows.scale.setScalar(1)};
  const frame=(force)=>{const k=S.tour?Math.min(1,ts/1.6):1,g=S.play?k*(.72+.2*Math.sin(ph)+.08*Math.sin(ph*2.7)):1;if(S.case=='fix'){const nw=items.filter(m=>m.userData.tag=='new');nw.forEach((m,i)=>m.visible=!S.play||window.__still||ts>.5+3.5*i/nw.length)}deform(g);wind();flow(g);const w=box.clientWidth,h=box.clientHeight;const D=dist*Math.max(1,1.45/(w/h));cam.position.set(D*Math.sin(az)*Math.cos(el),D*Math.sin(el),D*Math.cos(az)*Math.cos(el));cam.lookAt(0,0,0);rn.render(sc,cam)};
  const size=()=>{const w=box.clientWidth,h=box.clientHeight;rn.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();frame()};const ro=new ResizeObserver(size);ro.observe(box);
  const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting});io.observe(box);
  const loop=t=>{const dt=Math.min(60,t-t0);t0=t;if(S.play&&vis&&!window.__still){ph+=dt*.0022;if(S.tour){ts+=dt/1000;const n=TOUR[step][2];if(ts>n){setStep(step+1);go()}const b=document.querySelector(`#tour${step} i`);if(b)b.style.width=Math.min(100,ts/n*100)+'%';az=-.62+.22*Math.sin(ph*.11)}frame()}requestAnimationFrame(loop)};requestAnimationFrame(loop);
  const P=new Map();let pd=0;const cv=rn.domElement;cv.style.cursor='grab';cv.tabIndex=0;cv.setAttribute('aria-label','3D frame. Drag or use arrow keys to turn, plus and minus to zoom.');
  const turn=(x,y)=>{if(S.tour){S.tour=false;go()}az-=x;el=Math.max(-.05,Math.min(1.45,el+y));frame()},zoom=k=>{dist=Math.max(35,Math.min(150,dist*k));frame()};
  cv.onpointerdown=e=>{P.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{const o=P.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];P.set(e.pointerId,n);if(P.size==1)turn((n[0]-o[0])*.006,e.pointerType=='touch'?0:(n[1]-o[1])*.005);else{const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd)zoom(pd/d);pd=d}};
  cv.onpointerup=cv.onpointercancel=e=>{P.delete(e.pointerId);pd=0};
  cv.addEventListener('wheel',e=>{if(e.ctrlKey||document.activeElement==cv){e.preventDefault();zoom(1+Math.sign(e.deltaY)*.07)}},{passive:false});
  cv.onkeydown=e=>{const k={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]}[e.key];if(k){turn(...k);e.preventDefault()}if('+='.includes(e.key))zoom(.92);if(e.key=='-')zoom(1.08)};
  const mo=new MutationObserver(paint);mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paint);
  return{paint,frame,set:(p,q)=>{ph=p;if(q!=null)ts=q},step:i=>{S.tour=true;setStep(i);go()}}}

function go(){R=DC01.run(S);const id=document.activeElement?.id;text();if(id&&$(id)&&document.activeElement!==$(id))$(id).focus();gl&&gl.paint()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t){S.tour=true;S.play=true;setStep(+b.dataset.t)}else if(b.dataset.k){if(b.dataset.k=='case'||b.dataset.k=='fix'){S.tour=false;if(S.case=='fix')S.case='south'}const g=b.parentNode.id;S[b.dataset.k]=OPT[g][+b.dataset.i][0]}else if(b.id=='play')S.play=!S.play;else if(b.id=='cut')S.cut=!S.cut;go()});
$('open').onchange=e=>{S.open=e.target.checked;go()};$('rack').oninput=e=>{S.rack=+e.target.value;go()};$('mag').oninput=e=>{S.mag=+e.target.value;go()};
const start=d=>{for(const k in S)if(d&&k in d)S[k]=d[k];if(S.tour)setStep(0);R=DC01.run(S);text();try{gl=gl||init3d();window.__gl=gl;go()}catch(e){console.error(e);$('say').textContent='The 3D view could not start in this browser. The checks below still work.'}};
window.claude?.hot?.snapshot?.(()=>S);
start();
}
