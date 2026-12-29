'use strict';
// D-021 exact direct safe prefix. All safety decisions use BigInt rational arithmetic.
const S=require('./solver'), assert=require('node:assert/strict');
const {Q,cmp,str,mid,dot,det,choose,rank,interp}=S,Z=Q(0n),ONE=Q(1n);
const eq=(a,b)=>cmp(a,b)===0, abs=x=>x<0n?-x:x;
const capMin=(a,b)=>cmp(a.t,b.t)<0?a:cmp(a.t,b.t)>0?b:{t:a.t,closed:a.closed&&b.closed};
const allowed=(cap,t)=>cmp(t,cap.t)<0||(eq(t,cap.t)&&cap.closed);
const complete=()=>({t:ONE,closed:true});
const inc=(c,k,n=1)=>c[k]=(c[k]||0)+n;
const logits=z=>z.length===1?[Z,z[0]]:z;
const gap=(v,w,i)=>Q(v[w][0]*v[i][1]-v[i][0]*v[w][1],v[w][1]*v[i][1]);
const modelKey=N=>JSON.stringify(N,(_,v)=>typeof v==='bigint'?v.toString():v);
const normal=r=>{let g=r.reduce(S.gcd,0n);return g?r.map(x=>x/g).join(','):'0'};
const deltaFor=(N,e)=>e.delta===undefined?-(e.j===-1?N[e.l].b[e.i]:N[e.l].W[e.i][e.j]):BigInt(e.delta);
function mutate(N,e,t=ONE){
 const u=deltaFor(N,e)*t[0];assert(u%t[1]===0n);const v=u/t[1];
 return N.map((a,l)=>({W:a.W.map((w,i)=>w.map((x,j)=>x+(l===e.l&&i===e.i&&j===e.j?v:0n))),b:a.b.map((b,i)=>b+(l===e.l&&i===e.i&&e.j===-1?v:0n))}));
}
function targets(ref,points){
 return points.map((p,index)=>{
  let orig=logits(S.forward(ref,p.n,null,Z,p.d)),w=orig.reduce((j,z,i)=>cmp(z,orig[j])>0?i:j,0),g=null;
  for(let i=0;i<orig.length;i++)if(i!==w){const v=gap(orig,w,i);if(g===null||cmp(v,g)<0)g=v}
  return {p,w,half:Q(g[0],2n*g[1]),index};
 }).sort((a,b)=>cmp(a.half,b.half)||a.index-b.index)
}
function good(N,e,t,target){
 const {p,w,half}=target,v=logits(S.forward(N,p.n,e,t,p.d));
 for(let i=0;i<v.length;i++)if(i!==w){let g=gap(v,w,i);if(cmp(g,half)<0||(i<w&&g[0]<=0n))return false}
 return true
}
// At one fixed rational point each layer is piecewise affine in t; no global masks needed.
function segments(N,e,p){
 const d=deltaFor(N,e),xd=p.d;
 let seg=[{lo:Z,hi:ONE,A:p.n.map(x=>[x,0n])}];
 for(let l=0;l<N.length;l++){
  const next=[];
  for(let {lo,hi,A} of seg){
   const B=N[l].W.map((w,i)=>{
    let r=N[l].b[i]*xd,s=0n;
    for(let j=0;j<w.length;j++){r+=w[j]*A[j][0];s+=w[j]*A[j][1]}
    if(l===e.l&&i===e.i){
     if(e.j===-1)s+=d*xd;
     else{assert(A[e.j][1]===0n);s+=d*A[e.j][0]}
    }
    return [r,s]
   });
   if(l===N.length-1){next.push({lo,hi,A:B.length===1?[[0n,0n],B[0]]:B});continue}
   let roots=new Map([[str(lo),lo],[str(hi),hi]]);
   for(let [a,b] of B)if(b){let t=Q(-a,b);if(cmp(t,lo)>0&&cmp(t,hi)<0)roots.set(str(t),t)}
   const R=[...roots.values()].sort(cmp);
   for(let i=1;i<R.length;i++){let t=mid(R[i-1],R[i]);next.push({lo:R[i-1],hi:R[i],A:B.map(([a,b])=>a*t[1]+b*t[0]>0n?[a,b]:[0n,0n])})}
  }
  seg=next
 }
 return seg
}
function pointCap(N,e,target){
 let {p,w,half}=target,cap=complete();
 for(let {lo,hi,A} of segments(N,e,p)){
  for(let i=0;i<A.length;i++)if(i!==w){
   const a=A[w][0]-A[i][0], b=A[w][1]-A[i][1];
   for(let [u,v,strict] of [[a*half[1]-p.d*half[0],b*half[1],false],...(i<w?[[a,b,true]]:[])]){
    const lv=u*lo[1]+v*lo[0],hv=u*hi[1]+v*hi[0];
    if(lv<0n||(strict&&lv===0n)){cap=capMin(cap,{t:lo,closed:lv>=0n&&!strict});continue}
    if(v<0n&&(hv<0n||(strict&&hv===0n))){cap=capMin(cap,{t:Q(-u,v),closed:!strict})}
   }
  }
  if(cmp(cap.t,hi)<0||eq(cap.t,hi)&&!cap.closed)break
 }
 return cap
}
function cofactor(rows,d){return Array.from({length:d+1},(_,j)=>(j%2?-1n:1n)*det(rows.map(r=>r.filter((_,i)=>i!==j))))}
class Engine{
 constructor(ref,d,points,budget,opts={}){
  this.ref=ref;this.d=d;this.pts=targets(ref,points);this.budget=budget;this.opt=opts;this.stats={};
  this.refRank=opts.refRank||S.initRank(ref,d);this.refs=this.refRank.refs;this.G=this.refRank.g;
  this.essential=this.pts.filter(z=>cmp(z.half,Q(2n*budget[0],budget[1]))<=0);
  this.rowIds=new Map();this.minorMemo=new Map();this.vertexMemo=new Map();this.witness=new Map();this.state=null;this.epoch=0;
 }
 reset(N){
  const key=modelKey(N);
  if(key!==this.state){this.state=key;this.epoch++;this.rays=new Map();inc(this.stats,'states');if(this.rowIds.size>200000){this.rowIds.clear();this.minorMemo.clear()}}
 }
 vertex(rows){
  const u=S.uniqueRows(rows),key=this.d+':'+u.map(normal).sort().join('|');
  if(this.opt.cache!==false&&this.vertexMemo.has(key)){inc(this.stats,'vertex_hits');const v=this.vertexMemo.get(key);if(v.epoch!==this.epoch)inc(this.stats,'vertex_cross_state_hits');return v}
  inc(this.stats,'vertex_builds');let vs=S.vertices(u,this.d),out={vs,rank:rank([...vs.values()]),epoch:this.epoch};
  if(this.opt.cache!==false){if(this.vertexMemo.size>=20000)this.vertexMemo.clear();this.vertexMemo.set(key,out)}
  return out
 }
 cells(T,t){
  let out=[];for(let m of T){let rows=S.rowAt(m,t);if(m.bits.some((z,i)=>z&&rows[2*this.d+i].every(x=>x===0n)))continue;
   let r=this.vertex(rows);if(r.rank===this.d+1)out.push({m,rows,vs:r.vs})}
  return out
 }
 error(cs,t){
  let best=Z;
  for(let c of cs){let m=c.m;
   for(let ref of this.refs){let vs=this.vertex(c.rows.concat(ref.rows.slice(2*this.d))).vs;
    for(let v of vs.values())for(let j=0;j<m.O.length;j++){
     let dr=interp(m.O[j],m.P[j],t).map((x,k)=>x-ref.m.O[j][k]*t[1]),n=dot(dr,v),e=Q(abs(n),t[1]*v[this.d]);if(cmp(e,best)>0)best=e
    }
   }
  }
  return best
 }
 events(A,B,R,seen){
  let n=A.length,moving=A.map((r,i)=>r.some((x,j)=>x!==B[i][j]));
  for(let k of [this.d,this.d+1]){
   let L=A.map(r=>r.slice(0,k)),U=B.map(r=>r.slice(0,k));
   let ids=L.map((r,i)=>{let pair=r.concat(U[i]),g=pair.reduce(S.gcd,0n);if(!g)return -1;if(pair.find(x=>x)<0n)g=-g;let h=pair.map(x=>x/g).join(',');
    if(!this.rowIds.has(h))this.rowIds.set(h,this.rowIds.size);return this.rowIds.get(h)});
   for(let I of choose(n,k)){
    if(!I.some(i=>moving[i]))continue;
    let z=I.map(i=>ids[i]).sort((a,b)=>a-b);if(z[0]===-1||new Set(z).size<k)continue;
    const key=k+':'+z.join(',');
    if(seen.has(key)){inc(this.stats,'within_ray_minor_hits');continue}seen.add(key);
    let root;
    if(this.opt.cache!==false&&this.minorMemo.has(key)){inc(this.stats,'cross_ray_minor_hits');let v=this.minorMemo.get(key);if(v.epoch!==this.epoch)inc(this.stats,'minor_cross_state_hits');root=v.root}
    else{
      inc(this.stats,'minor_evals');let a=det(I.map(i=>L[i])),b=det(I.map(i=>U[i]));
      root=null;if(a!==b){let x=Q(-a,b-a);if(cmp(x,Z)>0&&cmp(x,ONE)<0)root=x}
      if(this.opt.cache!==false){if(this.minorMemo.size>=150000)this.minorMemo.clear();this.minorMemo.set(key,{root,epoch:this.epoch})}
    }
    if(root)R.set(str(root),root);
   }
  }
 }
 rejectEndpoint(N,e,t,all=false){
  let wkey=[e.l,e.i,e.j,deltaFor(N,e)>0n?1:-1].join(',');
  const witness=this.witness.get(wkey);
  const ps=all?this.pts:[...new Set([...(witness?[witness]:[]),...this.pts.slice(0,8)])];
  for(let p of ps){inc(this.stats,'endpoint_margin_checks');if(!good(N,e,t,p)){this.witness.set(wkey,p);inc(this.stats,'endpoint_vetoes');return p.index}}
  return null
 }
 endpoint(N,e){const f=this.rejectEndpoint(N,e,ONE,true);if(f!==null)return {reject:'endpoint margin',witness:f};
  const T=S.make(N,this.d,e).filter(m=>S.possible(m,this.d)),cs=this.cells(T,ONE);
  if(S.graph(cs,this.d)!==this.G)return {reject:'endpoint graph'};
  const err=this.error(cs,ONE);return cmp(err,this.budget)>0?{reject:'endpoint budget'}:{error:err}
 }
 ask(N,e,t,skipEndpoint=false){
  this.reset(N);const key=[e.l,e.i,e.j,deltaFor(N,e).toString()].join(',');
  let ray=this.rays.get(key);
  if(!ray){
   let bad=skipEndpoint?null:this.rejectEndpoint(N,e,t,false);if(bad!==null)return {accepted:false,reason:'endpoint margin',witness:bad};
   ray=new Ray(this,N,e);this.rays.set(key,ray);inc(this.stats,'ray_builds')
  }else inc(this.stats,'ray_hits');
  return ray.decide(t)
 }
}
class Ray{
 constructor(E,N,e){this.E=E;this.N=N;this.e=e;this.T=null;this.values=new Map();this.cellMemo=new Map();this.M=null;this.G=null;this.F=null;this.roots=new Map([[str(Z),Z],[str(ONE),ONE]]);this.seen=new Set()}
 templates(){if(!this.T)this.T=S.make(this.N,this.E.d,this.e).filter(m=>S.possible(m,this.E.d));return this.T}
 cells(t){let k=str(t);if(!this.cellMemo.has(k))this.cellMemo.set(k,this.E.cells(this.templates(),t));else inc(this.E.stats,'ray_cell_hits');return this.cellMemo.get(k)}
 error(t){let k=str(t);if(!this.values.has(k))this.values.set(k,this.E.error(this.cells(t),t));else inc(this.E.stats,'ray_error_hits');return this.values.get(k)}
 margin(){if(this.M)return this.M;let cap=complete();for(let p of this.E.essential){inc(this.E.stats,'exact_point_paths');cap=capMin(cap,pointCap(this.N,this.e,p))}
  this.M=cap;return cap}
 topology(){
  if(this.G)return this.G;let E=this.E,d=E.d,limit=this.margin().t;
  assert(S.graph(this.cells(Z),d)===E.G,'invalid start graph');
  // Output edit cannot affect hidden geometry.
  if(this.e.l===this.N.length-1||eq(limit,Z)){this.G={t:limit,closed:true};return this.G}
  for(let m of this.templates())E.events(m.A,m.B,this.roots,this.seen);
  const R=[...new Map([...this.roots].filter(([,t])=>cmp(t,limit)<=0).concat([[str(limit),limit]])).values()].sort(cmp);
  for(let i=1;i<R.length;i++){
   inc(E.stats,'graph_probes',2);
   if(S.graph(this.cells(mid(R[i-1],R[i])),d)!==E.G){this.G={t:R[i-1],closed:true};return this.G}
   if(S.graph(this.cells(R[i]),d)!==E.G){this.G={t:R[i],closed:false};return this.G}
  }
  this.G={t:limit,closed:true};return this.G
 }
 crossing(lo,hi){
  let E=this.E,d=E.d,t=mid(lo,hi),candidates=[];
  for(let c of this.cells(t))for(let ref of E.refs){
   let A=c.m.A.concat(ref.rows.slice(2*d)),B=c.m.B.concat(ref.rows.slice(2*d)),H=A.map((r,i)=>interp(r,B[i],t)),
    vs=E.vertex(H).vs;
   for(let v of vs.values()){
    let active=H.map((r,i)=>r.some(x=>x!==0n)&&dot(r,v)===0n?i:-1).filter(i=>i>=0);
    let I,Pm;for(let J of choose(active.length,d)){let ix=J.map(i=>active[i]);let p=cofactor(ix.map(i=>H[i]),d);if(p[d]){I=ix;Pm=p;break}}
    assert(I,'missing vertex basis');
    let P0=cofactor(I.map(i=>A[i]),d),P1=cofactor(I.map(i=>B[i]),d),ori=Pm[d]>0n?1n:-1n;
    for(let j=0;j<=d;j++)assert(Pm[j]===interp(P0,P1,t)[j]*t[1]**BigInt(d-1),'rank-one cofactor');
    for(let j=0;j<c.m.O.length;j++)for(let s of [-1n,1n]){
     let v0=c.m.O[j].map((x,k)=>s*(x-ref.m.O[j][k])*E.budget[1]-(k===d?E.budget[0]:0n));
     let v1=c.m.P[j].map((x,k)=>s*(x-ref.m.O[j][k])*E.budget[1]-(k===d?E.budget[0]:0n));
     let n0=ori*dot(v0,P0),n1=ori*dot(v1,P1);
     const lm=n0*(lo[1]-lo[0])+n1*lo[0], rm=n0*(hi[1]-hi[0])+n1*hi[0];
     assert(lm<=0n,'unsafe left crossing');
     if(rm>0n){let x=Q(-n0,n1-n0);assert(cmp(x,lo)>=0&&cmp(x,hi)<0);candidates.push(x)}
    }
   }
  }
  assert(candidates.length,'crossing absent');inc(E.stats,'functional_crossings');return candidates.sort(cmp)[0]
 }
 functional(){
  if(this.F)return this.F;let E=this.E,limit=capMin(this.margin(),this.topology()).t;
  assert(cmp(this.error(Z),E.budget)<=0,'invalid start error');
  if(eq(limit,Z)){this.F={t:limit,closed:true};return this.F}
  for(let m of this.templates())for(let ref of E.refs){let fixed=ref.rows.slice(2*E.d);E.events(m.A.concat(fixed),m.B.concat(fixed),this.roots,this.seen)}
  let R=[...new Map([...this.roots].filter(([,t])=>cmp(t,limit)<=0).concat([[str(limit),limit]])).values()].sort(cmp);
  for(let i=1;i<R.length;i++)if(cmp(this.error(R[i]),E.budget)>0){this.F={t:this.crossing(R[i-1],R[i]),closed:true};return this.F}
  this.F={t:limit,closed:true};return this.F
 }
 decide(t){
  for(let [name,f] of [['margin',()=>this.margin()],['topology',()=>this.topology()],['functional',()=>this.functional()]]){
   let cap=f();if(!allowed(cap,t)){inc(this.E.stats,'prefix_reject_'+name);return {accepted:false,reason:'prefix '+name,cap:str(cap.t),closed:cap.closed}}
  }
  let cap=capMin(capMin(this.M,this.G),this.F),peak=Z,tp=Z;
  for(let x of [...this.roots.values(),t].filter(x=>cmp(x,t)<=0).sort(cmp)){let y=this.error(x);if(cmp(y,peak)>0){peak=y;tp=x}}
  assert(cmp(peak,this.E.budget)<=0);
  return {accepted:true,reason:'accepted',cap:str(cap.t),closed:cap.closed,peak:str(peak),peak_t:str(tp),endpointError:str(this.error(t))}
 }
}
module.exports={Engine,Ray,targets,good,pointCap,segments,mutate,allowed,capMin,complete,modelKey};
