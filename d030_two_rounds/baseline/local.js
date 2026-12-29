'use strict';
// D025 local feasible-vertex event sweep, interval-local exploration, indexed endpoint verification.
const S=require('./solver'),P=require('./prefix'),B=require('./branch'),G=require('./geometry'),C=require('./fastclip'),assert=require('node:assert/strict');
const {Q,cmp,str,mid,rank,dot,interp}=S,Z=Q(0n),ONE=Q(1n);
const inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
const abs=x=>x<0n?-x:x;
const clipper=C.clip, lift=require('./lift'), ER=require('./exactrank');
function graphKey(masks,edges){return JSON.stringify([masks.slice().sort((a,b)=>a-b),edges.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])])}
function cell(rec,t,d,st){
 let {m,T}=rec,rows=S.rowAt(m,t);if(m.bits.some((z,i)=>z&&rows[2*d+i].every(x=>x===0n)))return null;
 let vs=new Map();for(let v of T)if(B.contains(v.I,t)){let p=B.point(interp(v.p0,v.p1,t));assert(p[d]>0n);vs.set(p.join(','),p);inc(st,'local_vertex_evals')}
 if(ER.capped(vs.values(),d+1)!==d+1)return null;return {m,rows,vs}
}
// Face shared by two activation cells: vertices of A where all differing bits have zero preactivation.
// Both closures agree there by layer induction. The face is rank d iff they are adjacent.
function adjacent(a,b,d){let diff=[];for(let i=0;i<a.m.bits.length;i++)if(a.m.bits[i]!==b.m.bits[i])diff.push(2*d+i);
 const common=[...a.vs.values()].filter(v=>diff.every(i=>dot(a.rows[i],v)===0n));return ER.capped(common,d)===d
}
function fullGraph(cs,d){let masks=cs.map(c=>c.m.mask),es=[];for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++)if(adjacent(cs[i],cs[j],d))es.push([Math.min(masks[i],masks[j]),Math.max(masks[i],masks[j])]);return graphKey(masks,es)}
function rowZero(a,b,lo,hi){let j=a.findIndex((z,i)=>z!==b[i]);if(j<0)return null;let q=Q(-a[j],b[j]-a[j]);return cmp(q,lo)>=0&&cmp(q,hi)<=0&&interp(a,b,q).every(z=>!z)?q:null}
// Vertex/row incidence determines a bounded polytope's face lattice. Feasible interval endpoints plus
// zero-vector sign conventions capture all incidence changes under a rank-one edit.
function sweep(records,d,lo,hi,target,st,opt={}){
 const events=new Map(),add=(t,i)=>{let k=str(t);if(!events.has(k))events.set(k,{t,ids:new Set()});if(i!==null)events.get(k).ids.add(i)};
 add(lo,null);add(hi,null);
 for(let [i,r] of records.entries()){
  for(let v of r.T){add(v.I.lo,i);add(v.I.hi,i)}
  for(let j=0;j<r.m.bits.length;j++)if(r.m.bits[j]){let z=rowZero(r.m.A[2*d+j],r.m.B[2*d+j],lo,hi);if(z)add(z,i)}
 }
 let R=[...events.values()].sort((a,b)=>cmp(a.t,b.t));inc(st,'local_events',R.length);
 let valid=new Set(),edges=new Map(),previous=new Set();
 function probe(t,changed){
  const cs=new Map(),get=i=>{if(!cs.has(i))cs.set(i,cell(records[i],t,d,st));return cs.get(i)};
  for(let i of changed){if(get(i))valid.add(i);else valid.delete(i)}
  // Unaffected cells retain their face incidence, so edges between them remain unchanged.
  for(let [key,[i,j]] of edges)if(changed.has(i)||changed.has(j))edges.delete(key);
  let dirty=[...changed].filter(i=>valid.has(i));
  for(let i of dirty)for(let j of valid)if(i!==j&&(!changed.has(j)||i<j)){
   inc(st,'local_adjacency_checks');let a=get(i),b=get(j);assert(a&&b,'stable incidence');
   if(adjacent(a,b,d))edges.set([Math.min(i,j),Math.max(i,j)].join(','),[i,j])
  }
  let g=graphKey([...valid].map(i=>records[i].m.mask),[...edges.values()].map(([i,j])=>[records[Math.min(i,j)].m.mask,records[Math.max(i,j)].m.mask]));
  // records are sorted by mask. Compare with the original all-pairs common-vertex graph in check mode.
  if(opt.check){let all=records.map(r=>cell(r,t,d,st)).filter(Boolean);assert.equal(g,S.graph(all,d),'incremental graph equality')}
  inc(st,'local_probes');inc(st,'local_cells_reused',records.length-changed.size);
  return g===target
 }
 if(!probe(lo,new Set(records.map((_,i)=>i))))return {t:lo,closed:false};
 for(let i=1;i<R.length;i++){
  const p=R[i-1],q=R[i],t=mid(p.t,q.t);
  if(!probe(t,p.ids))return {t:p.t,closed:true};
  if(!probe(q.t,q.ids))return {t:q.t,closed:false};
 }
 return {t:hi,closed:true}
}
class Engine extends B.Engine{
 constructor(ref,d,points,budget,opts={}){let st={};super(ref,d,points,budget,{...opts,clipper,rank:ER.capped,cofactor:require('./reduced').cofactor,refRank:opts.refRank||B.rankRef(ref,d,st,clipper)});Object.assign(this.stats,st)}
 trajectories(A,Bs,hi,lo=Z){
  if(this.opt.lift===false||this.d<5&&this.opt.lift!==true)return super.trajectories(A,Bs,hi,lo);
  const rows=new Map();for(let i=0;i<A.length;i++){let p=B.canonPair(A[i],Bs[i],true);if(p)rows.set(p[0].join(',')+';'+p[1].join(','),p)}
  let pairs=[...rows].sort((a,b)=>a[0].localeCompare(b[0])),key='lift:'+pairs.map(x=>x[0]).join('|')+'@'+str(lo)+':'+str(hi);
  inc(this.stats,'lift_requests');if(this.trajectoryMemo.has(key)){inc(this.stats,'lift_cache_hits');return this.trajectoryMemo.get(key)}
  // Geometry-only canonical rows preserve the affine pencil rank-one property.
  let T=lift.trajectories(pairs.map(x=>x[1][0]),pairs.map(x=>x[1][1]),this.d,lo,hi,this.stats,this.opt.check);
  this.trajectoryMemo.set(key,T);return T
 }
 endpoint(N,e){const f=this.rejectEndpoint(N,e,ONE,true);if(f!==null)return {reject:'endpoint margin',witness:f};const cs=this.outputCells(N,e,ONE);if(fullGraph(cs,this.d)!==this.G)return {reject:'endpoint graph'};const err=this.error(cs,ONE);return cmp(err,this.budget)>0?{reject:'endpoint budget'}:{error:err}}
 outputCells(N,e,t){return G.staticCells(N,this.d,e,t,this.stats,clipper)}
 ask(N,e,t,skipEndpoint=false){
  this.reset(N);let delta=e.delta===undefined?-(e.j===-1?N[e.l].b[e.i]:N[e.l].W[e.i][e.j]):BigInt(e.delta),key=[e.l,e.i,e.j,delta.toString()].join(',');
  let ray=this.rays.get(key);if(!ray){let bad=skipEndpoint?null:this.rejectEndpoint(N,e,t,false);if(bad!==null)return {accepted:false,reason:'endpoint margin',witness:bad};ray=new Ray(this,N,e);this.rays.set(key,ray);inc(this.stats,'ray_builds')}else inc(this.stats,'ray_hits');return ray.decide(t)
 }
}
class Ray extends B.Ray{
 // Partition only when many retained moving templates and there is useful reduction. Child
 // exploration is exact conservative; threshold modifies scheduling, never acceptance.
 topology(){
  if(this.G)return this.G;let E=this.E,d=E.d,limit=this.margin().t;
  if(this.e.l===this.N.length-1||cmp(limit,Z)===0){this.G={t:limit,closed:true};return this.G}
  this.geometry=[];const visited=new Map();
  const templates=(lo,hi)=>G.movingTemplates(this.N,d,this.e,hi,E.stats,lo,clipper);
  function cost(T,lo,hi){return T.reduce((n,m)=>n+G.binom(m.A.filter((r,i)=>G.mayTight([r,m.B[i]],hi,d,lo)).length,d),0)}
  const walk=(lo,hi,T,depth)=>{
   inc(E.stats,'partition_candidates');let work=cost(T,lo,hi);
   // Split on observed mask reduction. A large proxy by itself cannot justify extra work.
   if(depth<(E.opt.splitDepth??2)&&T.length>=(E.opt.splitMinTemplates??4)&&work>(E.opt.splitWork??2000)){
    let md=mid(lo,hi),left=templates(lo,md),right=templates(md,hi);inc(E.stats,'partition_trials');
    let aWork=cost(left,lo,md),bWork=cost(right,md,hi);
    if(aWork+bWork<=1.8*work && Math.min(aWork,bWork)<.85*work && Math.max(aWork,bWork)<=work){
     inc(E.stats,'partition_splits');let a=walk(lo,md,left,depth+1);if(cmp(a.t,md)<0||!a.closed)return a;return walk(md,hi,right,depth+1);
    }inc(E.stats,'partition_declined')
   }
   inc(E.stats,'partition_leaves');
   let records=T.map(m=>({m,T:E.trajectories(m.A,m.B,hi,lo)})).filter(x=>x.T.length);
   for(let r of records){let q=visited.get(r.m.mask);if(!q){q={m:r.m,T:[]};visited.set(r.m.mask,q)}q.T.push(...r.T)}
   return sweep(records,d,lo,hi,E.G,E.stats,E.opt);
  };
  let result=walk(Z,limit,templates(Z,limit),0);this.geometry=[...visited.values()].sort((a,b)=>a.m.mask-b.m.mask);
  this.G=result;return this.G
 }
}
// Independent final static verifier: rebuild exact cells by incremental clipping, not all d-bases.
// No dependency on kinetic trajectories/accepted results/cache; check each overlay using a fresh vertex set.
function verifyFinal(ref,best,d,train,budget,opts={}){
 const st={},r=G.staticCells(ref,d,null,Z,st,clipper),cs=G.staticCells(best,d,null,Z,st,clipper);
 const rg=fullGraph(r,d),g=fullGraph(cs,d);assert.equal(g,rg,'final graph');
 // Keep direct original graph equality as an inexpensive cross-check, not minor enumeration.
 assert.equal(g,S.graph(cs,d));assert.equal(rg,S.graph(r,d));
 let err=Z;
 for(let c of cs)for(let b of r){let V=c.vs,H=S.uniqueRows(c.rows),seen=new Set(H.map(x=>x.join(',')));
  for(let z of S.uniqueRows(b.rows.slice(2*d))){if(seen.has(z.join(',')))continue;V=clipper(V,H,z,d,st);if(!V.size)break;H.push(z);seen.add(z.join(','))}
  for(let v of V.values())for(let j=0;j<c.m.O.length;j++){let a=dot(c.m.O[j].map((x,k)=>x-b.m.O[j][k]),v),e=Q(abs(a),v[d]);if(cmp(e,err)>0)err=e}
 }
 assert(cmp(err,budget)<=0,'final error budget');for(let p of P.targets(ref,train))assert(P.good(best,null,Z,p),'final training margin');
 return {err,stats:st,graph:g}
}
module.exports={Engine,Ray,sweep,fullGraph,adjacent,verifyFinal,rankRef:(N,d)=>B.rankRef(N,d,{},clipper)};
