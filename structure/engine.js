/* DC01 structural screening engine. Units: feet, pounds, inches where noted. Preliminary, not an engineer's design.
   Runs in the page (window.DC01) and in node (module.exports). */
(function(root){
const E=29000; // ksi
const G={ // geometry read from the 28 Dec 2026 model export; x=0 west face, y=0 south face, z=0 top of slab
  L:63.62,B:23.59,h:15.5,roofArea:1531,wallTop:13.61,postTop:12.45,beamC:13.03,
  posts:[1.185,11.155,22.635,33.465,39.795,45.44,51.085,56.725,62.465],
  frames:[1.185,22.635,62.465],
  roof:[['B1',1.185],['J-01',6.17],['J-07',10.93],['B3',16.895],['B1',22.635],['J-02',28.05],['J-08',33.24],['J-03',39.8],['J-04',45.44],['J-05',51.08],['J-06',56.73],['B1',62.465]],
  span:22.11,yS:.47,yN:23.12};
const hss=(b,h,t)=>{const I=(b,h)=>b*h**3/12,Z=(b,h)=>b*h*h/4,i=b-2*t,j=h-2*t; // b wide, h deep in bending; corner radii taken as ~5%
  const A=.96*(b*h-i*j),Ix=.95*(I(b,h)-I(i,j)),Zx=.95*(Z(b,h)-Z(i,j)),Iy=.95*(I(h,b)-I(j,i));return{A,I:Ix,Z:Zx,S:Ix/(h/2),r:Math.sqrt(Math.min(Ix,Iy)/A)}};
const SEC={post:hss(6,3,.233),       // bending north-south acts across the 3 in depth
  brace:hss(3,4,.233),brace2:hss(4,4,.233),jamb:hss(3,3,.233),
  B1:{A:10.7,I:328,Z:53}};
const stud=(d,t)=>{const f=1.625,l=.5,I=.926*(2*f*t*((d-t)/2)**2+t*d**3/12+2*l*t*(d/2-l/2)**2);return{I,S:I/(d/2)}};
const lerpLog=(a,g1,g2,a1,a2)=>a<=a1?g1:a>=a2?g2:g1+(g2-g1)*Math.log10(a/a1)/Math.log10(a2/a1);
const phiPn=(s,Lin,Fy=46)=>{const k=Lin/s.r,Fe=Math.PI**2*E/k**2,F=Fy/Fe<=2.25?Math.pow(.658,Fy/Fe)*Fy:.877*Fe;return .9*F*s.A}; // kip

/* small 2D frame solver: nodes[[x,z]], members[{i,j,A,I,ri,rj}] with optional pinned ends, kip and inch */
function frame(nodes,mem,fix,load){
  const n=nodes.length*3,K=Array.from({length:n},()=>new Float64Array(n)),F=new Float64Array(n);
  const kl=m=>{const[a,b]=[nodes[m.i],nodes[m.j]],dx=(b[0]-a[0])*12,dz=(b[1]-a[1])*12,L=Math.hypot(dx,dz),c=dx/L,s=dz/L,EA=E*m.A/L,EI=E*m.I;
    let k=Array.from({length:6},()=>new Float64Array(6));k[0][0]=k[3][3]=EA;k[0][3]=k[3][0]=-EA;
    const b4=[[12/L**3,6/L**2,-12/L**3,6/L**2],[6/L**2,4/L,-6/L**2,2/L],[-12/L**3,-6/L**2,12/L**3,-6/L**2],[6/L**2,2/L,-6/L**2,4/L]],id=[1,2,4,5];
    for(let p=0;p<4;p++)for(let q=0;q<4;q++)k[id[p]][id[q]]=EI*b4[p][q];
    for(const r of[m.ri?2:-1,m.rj?5:-1])if(r>=0){const p=k[r][r];if(p>1e-9){const o=k.map(x=>x.slice());for(let a=0;a<6;a++)for(let b=0;b<6;b++)k[a][b]=o[a][b]-o[a][r]*o[r][b]/p}}
    const T=[[c,s,0,0,0,0],[-s,c,0,0,0,0],[0,0,1,0,0,0],[0,0,0,c,s,0],[0,0,0,-s,c,0],[0,0,0,0,0,1]];return{k,T,d:[0,1,2].map(q=>m.i*3+q).concat([0,1,2].map(q=>m.j*3+q))}};
  const parts=mem.map(kl);
  for(const{k,T,d}of parts)for(let a=0;a<6;a++)for(let b=0;b<6;b++){let v=0;for(let p=0;p<6;p++)for(let q=0;q<6;q++)v+=T[p][a]*k[p][q]*T[q][b];K[d[a]][d[b]]+=v}
  for(const[d,v]of load)F[d]+=v;
  for(let i=0;i<n;i++)if(K[i][i]<1e-6)K[i][i]=1; // free pinned rotations
  for(const d of fix){for(let i=0;i<n;i++)K[d][i]=K[i][d]=0;K[d][d]=1;F[d]=0}
  const u=F.slice(),A=K.map(r=>r.slice());
  for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[u[i],u[p]]=[u[p],u[i]];
    for(let r=i+1;r<n;r++){const f=A[r][i]/A[i][i];if(f){for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];u[r]-=f*u[i]}}}
  for(let i=n-1;i>=0;i--){for(let c=i+1;c<n;c++)u[i]-=A[i][c]*u[c];u[i]/=A[i][i]}
  const forces=parts.map(({k,T,d})=>{const l=T.map(r=>r.reduce((s,v,q)=>s+v*u[d[q]],0));return k.map(r=>r.reduce((s,v,q)=>s+v*l[q],0))});
  return{u,forces}}
const pin=b=>[b*3,b*3+1];

/* transverse frame with one kip pushed north at the roof; everything is linear so results scale */
function portal(fixed){const H=G.beamC,y1=0,y2=22.65,k=1.75,zk=11.15;
  const N=[[y1,0],[y1,zk],[y1,H],[k,H],[y2-k,H],[y2,H],[y2,zk],[y2,0]],P=SEC.post,B=SEC.B1,R=SEC.brace;
  const M=[{i:0,j:1,...P},{i:1,j:2,...P,rj:1},{i:2,j:3,...B},{i:3,j:4,...B},{i:4,j:5,...B},{i:6,j:5,...P,rj:1},{i:7,j:6,...P},{i:1,j:3,...R,ri:1,rj:1},{i:6,j:4,...R,ri:1,rj:1}];
  const r=frame(N,M,fixed?[0,1,2,21,22,23]:[...pin(0),...pin(7)],[[6,.5],[15,.5]]);
  return{drift:r.u[6],M:Math.max(...[0,6].flatMap(m=>[Math.abs(r.forces[m][2]),Math.abs(r.forces[m][5])])),knee:Math.max(Math.abs(r.forces[7][0]),Math.abs(r.forces[8][0]))}}
function braced(w,s){const H=G.beamC,N=[[0,0],[0,H],[w,H],[w,0]],P=SEC.post;
  const r=frame(N,[{i:0,j:1,...P,rj:1},{i:1,j:2,...SEC.B1},{i:3,j:2,...P,rj:1},{i:0,j:2,...s,ri:1,rj:1}],[...pin(0),...pin(3)],[[3,1]]);
  return{drift:r.u[3],N:Math.abs(r.forces[3][0]),len:Math.hypot(w,H),up:H/w}}
const BAYS=[{x:1.185,y0:11.13,y1:.48},{x:22.635,y0:15.48,y1:4.53},{x:62.465,y0:14.73,y1:23.11}]; // braced bays: y0 foot of diagonal, y1 top
for(const b of BAYS)b.w=Math.abs(b.y1-b.y0);

function run(o){
  const R15=o.V>=119?3.26:o.V>=114?2.82:2.51; // NOAA Atlas 14, 15 minute depth, 500/200/100 year
  const {V=107,exp='C',open=false,Lr=20,rack=2500,fix=false}=o,k=exp=='C'?.851:.573;
  const q=.00256*k*V*V,qd=.85*q,gi=open?.55:.18,C=[];
  const D=20,Dmin=10,Jw=6.7;
  const add=(id,grp,name,dc,dem,cap,why)=>C.push({id,grp,name,dc,dem,cap,why});
  const f0=x=>Math.round(x).toLocaleString('en-US'),f1=x=>x.toFixed(1),f2=x=>x.toFixed(2);
  /* roof joists */
  const lines=G.roof.map((r,i,a)=>({n:r[0],x:r[1],trib:((a[i+1]||a[i])[1]-(a[i-1]||a[i])[1])/2+(i==0||i==a.length-1?1.1:0)}));
  const L=22,Mcap=353*L*L/8/1000,J=lines.filter(l=>l.n[0]=='J').map(l=>{
    const w=(D+Lr)*l.trib+Jw,n=+l.n.slice(2),tray=n>=3&&n<=6?50*l.trib:0,hood=({3:.5,4:1,5:1,6:.5}[n]||0)*350;
    const M=(w*L*L/8+tray*4.7+hood/2*9.1)/1000;
    const ae=Math.max(l.trib*L,L*L/3),z=.6*G.h,g2=-lerpLog(ae,2.3,1.4,10,500),g1=-lerpLog(ae,1.7,1,10,500),len=24.4;
    const g=(2*z*g2+(len-2*z)*g1)/len,up=(.6*qd*(-g+gi)-.6*(Dmin))*l.trib-.6*Jw;
    const defl=5*(Lr*l.trib/12)*(21.67*12)**4/(384*E*1000*58.6)*1.15;
    return{...l,M,w,up,Mu:up*L*L/8/1000,R:w*L/2+tray+hood/2,defl,g}});
  const jg=J.reduce((a,b)=>a.M>b.M?a:b),ju=J.reduce((a,b)=>a.Mu>b.Mu?a:b);
  add('joistG','joist','Roof joists carrying weight',jg.M/Mcap,`${f1(jg.M)} kip-ft in ${jg.n}`,`${f1(Mcap)} kip-ft, 14K4 at 22 ft`,'Roof weight, 20 psf roof live load, cable trays and the new roof vents.');
  const chord=Lb=>{const kl=Lb*12/.657,Fe=Math.PI**2*E/kl**2,F=50/Fe<=2.25?Math.pow(.658,50/Fe)*50:.877*Fe;return Mcap*Math.min(1,F/1.67/30)};
  const Lb=fix?5.5:22,uc=chord(Lb);
  add('joistU','joist','Roof joists lifted by wind',Math.max(0,ju.Mu)/uc,`${f1(Math.max(0,ju.Mu))} kip-ft reversed in ${ju.n}`,`${f1(uc)} kip-ft, bottom chord braced every ${Lb} ft`,'Suction puts the thin bottom chord in compression. Before the update, no bridging stopped it buckling sideways.');
  /* deck */
  const dk=[3,2].map(z=>{const ae=14.4,g=lerpLog(ae,z==3?3.2:2.3,1.4,10,500);return .6*qd*(g+gi)-.6*8});
  add('deck','deck','Roof deck at the corners',Math.max(0,dk[0])/(fix?75:45),`${f0(dk[0])} psf net suction`,fix?'75 psf, specified rating':'45 psf, typical 20 ga deck rating','Corners see about twice the suction of the middle. A product is still to be chosen.');
  /* main wind force */
  const pN=qd*.85*(.8+.5),pE=qd*.85*(.8+.265),ht=15.4-G.wallTop/2,HN=Math.max(pN,16)*ht*G.L/1000,HE=Math.max(pE,16)*ht*G.B/1000;
  const tr=G.frames.map((x,i,a)=>(((a[i+1]??2*G.L-x)-(a[i-1]??-x))/2)/1).map((t,i)=>i==0?(G.frames[1]+G.frames[0])/2:i==2?G.L-(G.frames[1]+G.frames[2])/2:t);
  const F=tr.map(t=>HN*t/G.L),m=F.indexOf(Math.max(...F)),pt=portal(false),ptF=portal(true);
  const Hin=G.beamC*12,lim=Hin/400,svc=.42; // drift checked at about a 10-year wind
  const pc=.9*46*SEC.post.Z;let drift;
  if(!fix){drift=F.map(f=>f*pt.drift*svc);
    add('swayM','post','Posts bending in a north or south wind',F[m]*pt.M/pc,`${f0(F[m]*pt.M/12)} kip-ft per post`,`${f1(pc/12)} kip-ft, HSS6x3x1/4 bent the thin way`,'Six short knee braces used to make the posts resist this wind by bending, and the posts are under 3 in deep that way. The new diagonals do that work now.');
    add('swayD','post','Sway in a north or south wind',drift[m]/lim,`${f1(drift[m])} in at the roof`,`${f2(lim)} in, height/400`,'Checked in about a 10-year storm, not the full design wind. This much movement would tear panel joints, pipes and conduit.');
  }else{const br=BAYS.map((b,i)=>({...b,...braced(b.w,SEC.brace2)}));drift=F.map((f,i)=>f*br[i].drift*svc);
    const u=br.map((b,i)=>F[i]*b.N/phiPn(SEC.brace2,b.len*12)),w=u.indexOf(Math.max(...u));
    add('swayM','post','North or south wind on the new braces',u[w],`${f1(F[w]*br[w].N)} kip in one brace`,`${f1(phiPn(SEC.brace2,br[w].len*12))} kip, HSS4x4x1/4`,'Three diagonal braces carry the wind straight to the foundation, so the posts no longer bend.');
    const d=Math.max(...drift);add('swayD','post','Sway in a north or south wind',d/lim,`${f2(d)} in at the roof`,`${f2(lim)} in, height/400`,'Brace stretch only. Connection slip and foundation movement are extra.')}
  const bl=Math.hypot(5.645,12.45)*12,bN=HE/2*bl/12/5.645;
  add('brace','brace','Diagonal braces, east or west wind',bN/phiPn(SEC.brace,bl),`${f1(bN)} kip in each`,`${f1(phiPn(SEC.brace,bl))} kip, HSS4x3x1/4`,'One brace in each long wall. The member is large enough. Its end plates and welds are not designed.');
  const driftE=HE/2/(E*SEC.brace.A*(5.645*12/bl)**2/bl)*svc;
  /* walls */
  const a=62,gz=z=>.9*lerpLog(a,z==5?1.4:1.1,.8,10,500),pw=qd*(gz(4)+gi),Hs=G.wallTop,st=stud(3.25,.0566);
  const sM=(t,p)=>p*t*Hs*Hs/8*12/1000,sD=(t,p,I)=>5*(svc*p*t/12)*(Hs*12)**4/(384*E*1000*I),cS=.9*.95*50*st.S,dl=Hs*12/240;
  const chk=(t,cap,I)=>Math.max(sM(t,pw)/cap,sD(t,pw,I)/dl);
  add('wall','wall','Wall studs between openings',chk(1.333,cS,st.I),`${f0(pw)} psf suction, ${f2(sD(1.333,pw,st.I))} in bow`,`${f2(dl)} in, height/240`,'Assumes 3-1/4 in steel studs, 16 gauge, 16 in apart. The model shows only an empty zone for the ordinary studs.');
  const jb=(id,name,w)=>{const t=w/2+.667,big=w>4,I=fix?(big?SEC.jamb.I:2*st.I):st.I,cap=fix?(big?.9*46*SEC.jamb.Z:2*cS):cS;
    add(id,'open',name,chk(t,cap,I),`${f1(sM(t,pw))} kip-in, ${f2(sD(t,pw,I))} in bow`,`${f1(cap)} kip-in, ${f2(dl)} in`,`Each side of the ${f1(w)} ft opening carries the wind on half of it. ${big?'':'All eight wall vents are checked at the widest size. '}The earlier model had no framing there.`)};
  jb('jambW','Sides of the large windows',7.87);jb('jambV','Sides of the new wall vents',3.33);
  /* floor and gravity foundation */
  const foam=rack/(2.13*5.44)+100,fc=25*144/3;
  add('slab','slab','Floor under the server racks',foam/fc,`${f0(foam)} psf on the foam`,`${f0(fc)} psf long-term, 25 psi foam`,`20 racks at ${f0(rack)} lb. Slab reinforcement, rolling loads and joints are not checked.`);
  const bear=((D+Lr)*11.9+10*Hs+1.5*1.83*150+100*1.5)/1.5;
  add('foot','foot','Foundation strips carrying weight',bear/1500,`${f0(bear)} psf on the soil`,'1,500 psf, code default for clay','Weight alone is fine. Swelling clay and wind uplift are separate problems, listed below.');
  /* anchorage demands */
  const postUp=Math.max(0,ju.up*L/2/1000),bu=fix?Math.max(...BAYS.map((b,i)=>.6*F[i]*G.beamC/b.w)):.6*F[m]*G.beamC/22.65;
  const hood=qd*1.5*25-.9*350,hoodS=qd*1.9*12,cz=(z,g)=>qd*(g*(z?.9:1)+gi);
  const zones={r1:-cz(0,1.7),r2:-cz(0,2.3),r3:-cz(0,3.2),w4:-cz(1,1.1),w5:-cz(1,1.4),wp:qd*(.9*1+gi)};
  /* tie-downs, strength level: roof uplift reaching each post pair plus the brace couple */
  const ups=G.posts.map(()=>0);lines.forEach(l=>{const e=l.x<.6*G.h||l.x>G.L-.6*G.h,z=.6*G.h,g3=lerpLog(161,3.2,1.4,10,500),g2=lerpLog(161,2.3,1.4,10,500),g1=lerpLog(161,1.7,1,10,500);
    const g=(2*z*(e?(g3+g2)/2:g2)+(24.4-2*z)*(e?g2:g1))/24.4,r=Math.max(0,((qd*(g+gi)-.9*Dmin)*l.trib-.9*(l.n[0]=='B'?36:Jw))*12.2/1000);
    const i=G.posts.findIndex(p=>Math.abs(p-l.x)<.4);if(i>=0)ups[i]+=r;else{const b=G.posts.findIndex(p=>p>l.x),a=b-1,s=G.posts[b]-G.posts[a];ups[a]+=r*(G.posts[b]-l.x)/s;ups[b]+=r*(l.x-G.posts[a])/s}});
  const tie=[ups[0]+F[0]*G.beamC/BAYS[0].w,F[1]*G.beamC/BAYS[1].w,ups[8]+F[2]*G.beamC/BAYS[2].w,ups[4]+HE/2*12.45/5.645,Math.max(...ups)],tm=Math.max(...tie);
  // 3/4 in anchors 12 in into an 18 in wide strip, 5.7 in from the edge, 3,000 psi, cracked
  const ho=12,An=(18+8+18)*18,Ncb=.7*An/(9*ho*ho)*(.7+.3*5.7/18)*24*Math.sqrt(3000)*ho**1.5/1000;
  if(fix)add('tie','tie','Tie-downs to the foundation',tm/Ncb,`${f1(tm)} kip uplift at the worst post`,`${f1(Ncb)} kip, concrete breakout`,'Anchor rods through steel base plates at every post.');
  else C.push({id:'tie',grp:'tie',name:'Tie-downs to the foundation',dc:Infinity,dem:`${f1(Math.max(...ups))} kip uplift at the worst post`,cap:'none, no anchors were drawn',why:'Nothing in the earlier design tied the posts to the foundation. Now every post has a base plate and anchor rods.'});
  const lat=(P,h,b)=>{let d=4;for(let i=0;i<60;i++){const S=2*100*Math.min(d,12)/3,A=2.34*P/(S*b);d=.5*A*(1+Math.sqrt(1+4.36*h/A))}return d}; // embedded post, clay
  const scr=[['Generator screen posts',9.7,6,6.5],['Heat pump screen posts',6.75,6,5]].map(([n,h,s,d])=>{const P=.6*q*.85*.85*1.4*h*s;return{n,need:lat(P,h*.55+.6,2.12),have:fix?d:2}});
  return{V,exp,open,fix,q,qd,gi,checks:C,joists:J,frameLoads:F,HN,HE,pN,pE,drift,driftE,lim,zones,ups,tie,postUp,braceUp:bu,hood,hoodS,scr,fixedBase:F[m]*ptF.drift*svc,fixedM:F[m]*ptF.M/pc,seis:.01*(D*G.roofArea+10*175*6.8)/1000,rain:R15*4,flow:R15*4*G.roofArea/43200*448.8,cap:{pc,uc,Mcap}}}
root.DC01={run,frame,portal,braced,G,SEC,BAYS,stud,phiPn};
if(typeof module!='undefined')module.exports=root.DC01;
})(typeof window!='undefined'?window:globalThis);
