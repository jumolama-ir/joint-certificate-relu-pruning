'use strict';
// D024 exact feasible-basis branch bounds, incremental template traversal and bounded geometry caches.
const S=require('./solver'),P=require('./prefix'),assert=require('node:assert/strict');
const G=require('./geometry');
const {Q,cmp,str,mid,dot,det,choose,rank,interp,gcd}=S,Z=Q(0n),ONE=Q(1n);
const abs=x=>x<0n?-x:x, inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
const norm=r=>{let g=r.reduce(gcd,0n);return g?r.map(x=>x/g):r};
const keyr=r=>r.join(',');
const canonPair=(a,b,signed=false)=>{let p=a.concat(b),g=p.reduce(gcd,0n);if(!g)return null;if(!signed&&p.find(x=>x)<0n)g=-g;return [p.slice(0,a.length).map(x=>x/g),p.slice(a.length).map(x=>x/g)]};
const pairKey=p=>p[0].join(',')+';'+p[1].join(',');
const point=v=>{let g=v.reduce(gcd,0n);if(v.at(-1)<0n)g=-g;return v.map(x=>x/g)};
const cofactor=(rows,d)=>Array.from({length:d+1},(_,j)=>(j%2?-1n:1n)*det(rows.map(r=>r.filter((_,i)=>i!==j))));
const affineAt=(a,b,t)=>a*(t[1]-t[0])+b*t[0];
const root=(a,b)=>Q(-a,b-a);
function interval(lo=Z,hi=ONE){return {lo,hi,lc:true,hc:true}}
function empty(I){const c=cmp(I.lo,I.hi);return c>0||c===0&&!(I.lc&&I.hc)}
function constrain(I,a,b,strict=false){
 if(a===b){if(a<0n||strict&&a===0n)return null;return I}
 let t=root(a,b),closed=!strict;
 if(b>a){let c=cmp(t,I.lo);if(c>0){I.lo=t;I.lc=closed}else if(!c)I.lc=I.lc&&closed}
 else{let c=cmp(t,I.hi);if(c<0){I.hi=t;I.hc=closed}else if(!c)I.hc=I.hc&&closed}
 return empty(I)?null:I
}
function contains(I,t){let l=cmp(t,I.lo),h=cmp(t,I.hi);return (l>0||!l&&I.lc)&&(h<0||!h&&I.hc)}
function ratioAt(a,b,p0,p1,t,orientation){
 let den=affineAt(p0,p1,t),n=affineAt(a,b,t);
 if(!den){assert(!n,'bounded vertex ratio finite');den=p1-p0;n=b-a;assert(den)}
 return Q(n,den)
}
function boxVertices(d){let V=new Map();for(let m=0;m<2**d;m++){let v=Array.from({length:d},(_,j)=>m>>j&1?1n:-1n).concat(1n);V.set(keyr(v),v)}return V}
// Exact polytope clipping, including lower-dimensional faces. All previous active inequalities remain available.
function clip(V,H,r,d,st){
 if(!V.size)return V;let pos=[],neg=[],on=[],z=new Map();
 for(let [k,v] of V){let a=dot(r,v);z.set(k,a);(a>0n?pos:a<0n?neg:on).push([k,v])}
 if(!neg.length)return V;
 let out=new Map([...pos,...on]);if(!pos.length)return out;
 let active=new Map();for(let [k,v] of [...pos,...neg])active.set(k,H.map((h,i)=>dot(h,v)===0n?i:-1).filter(j=>j>=0));
 for(let [a,u] of pos)for(let [b,v] of neg){let set=new Set(active.get(b)),common=active.get(a).filter(i=>set.has(i));if(common.length<d-1)continue;
  inc(st,'clip_edge_tests');if(rank(common.map(i=>H[i].slice(0,d)))!==d-1)continue;
  let w=point(u.map((x,i)=>z.get(a)*v[i]-z.get(b)*x));assert(dot(r,w)===0n);out.set(keyr(w),w);inc(st,'clip_intersections')
 }
 return out
}
function bounds(V,d){let lo=Array(d).fill(null),hi=lo.slice();for(let v of V.values())for(let j=0;j<d;j++){let q=Q(v[j],v[d]);if(lo[j]===null||cmp(q,lo[j])<0)lo[j]=q;if(hi[j]===null||cmp(q,hi[j])>0)hi[j]=q}return {lo,hi}}
function movingBounds(T,d){let lo=Array(d).fill(null),hi=lo.slice();for(let v of T)for(let t of [v.I.lo,v.I.hi])for(let j=0;j<d;j++){let q=ratioAt(v.p0[j],v.p1[j],v.p0[d],v.p1[d],t,v.s);if(lo[j]===null||cmp(q,lo[j])<0)lo[j]=q;if(hi[j]===null||cmp(q,hi[j])>0)hi[j]=q}return {lo,hi}}
const disjoint=(a,b)=>a.lo.some((x,j)=>x===null||b.lo[j]===null||cmp(x,b.hi[j])>0||cmp(b.lo[j],a.hi[j])>0);
function binom(n,k){let a=1;for(let i=1;i<=k;i++)a=a*(n-i+1)/i;return a}
function rankRef(N,d,st={},clipper){const cs=G.staticCells(N,d,null,Z,st,clipper),g=S.graph(cs,d);let lower=Array(N.at(-1).b.length).fill(null),upper=lower.slice();for(let c of cs)for(let v of c.vs.values())for(let j=0;j<lower.length;j++){let q=Q(dot(c.m.O[j],v),v[d]);if(lower[j]===null||cmp(q,lower[j])<0)lower[j]=q;if(upper[j]===null||cmp(q,upper[j])>0)upper[j]=q}let scale=Z;for(let j=0;j<lower.length;j++){let a=lower[j],b=upper[j];let q=Q(b[0]*a[1]-a[0]*b[1],b[1]*a[1]);if(cmp(q,scale)>0)scale=q}return {refs:cs,g,scale}}
class Engine extends P.Engine{
 constructor(ref,d,points,budget,opts={}){const rstats={};super(ref,d,points,budget,{...opts,refRank:opts.refRank||rankRef(ref,d,rstats)});Object.assign(this.stats,rstats);this.bases=new G.BoundedCache(40000,2500000,v=>2*(d+1)+2);this.trajectoryMemo=new G.BoundedCache(220,400000,v=>1+v.length*(2*d+10));this.minorMemo=new G.BoundedCache(50000,250000,v=>3);this.vertexMemo=new G.BoundedCache(5000,800000,v=>1+v.vs.size*(d+2));this.ids=new G.BoundedCache(60000,600000,v=>1);this.nextId=0;this.refBounds=this.refs.map(r=>bounds(r.vs,d));}
 rowId(z){let v=this.ids.get(z);if(v===undefined){v=this.nextId++;this.ids.set(z,v)}return v}
 reset(N){super.reset(N);if(!(this.rays instanceof G.BoundedCache))this.rays=new G.BoundedCache(12,12,()=>1)}
 cacheStats(){for(let [k,v] of [['basis',this.bases],['trajectory',this.trajectoryMemo],['minor',this.minorMemo],['vertex',this.vertexMemo],['row_id',this.ids],['ray',this.rays]]){if(v instanceof G.BoundedCache){this.stats[k+'_cache_peak_units']=v.peak;this.stats[k+'_cache_evictions']=v.evictions;this.stats[k+'_cache_entries']=v.size}}}
 endpoint(N,e){const f=this.rejectEndpoint(N,e,ONE,true);if(f!==null)return {reject:'endpoint margin',witness:f};const cs=G.staticCells(N,this.d,e,ONE,this.stats);if(S.graph(cs,this.d)!==this.G)return {reject:'endpoint graph'};const err=this.error(cs,ONE);return cmp(err,this.budget)>0?{reject:'endpoint budget'}:{error:err}}
 outputCells(N,e,t){return G.staticCells(N,this.d,e,t,this.stats)}
 vertex(rows,seed=null){
  const u=S.uniqueRows(rows),key=this.d+':'+u.map(keyr).sort().join('|');
  if(this.opt.cache!==false&&this.vertexMemo.has(key)){const v=this.vertexMemo.get(key);inc(this.stats,'vertex_hits');if(v.epoch!==this.epoch)inc(this.stats,'vertex_cross_state_hits');return v}
  inc(this.stats,'vertex_builds');
  let vs,d=this.d;
  // Deterministic work proxy. Enumeration for tiny constraint sets; clipping for costly combinations.
  if(!seed&&binom(u.length,d)<=70){vs=S.vertices(u,d);inc(this.stats,'enum_vertex_builds')}
  else {
   inc(this.stats,'clip_vertex_builds');
   let H=seed?S.uniqueRows(seed.rows):S.box(d),V=seed?seed.vs:boxVertices(d),seen=new Set(H.map(keyr));if(seed)inc(this.stats,'overlay_vertex_seed_reuse');
   for(let r of u){let k=keyr(r);if(seen.has(k))continue;
    V=(this.opt.clipper||clip)(V,H,r,d,this.stats);H.push(r);seen.add(k);if(!V.size)break
   }
   vs=V
  }
  let v={vs,rank:this.opt.rank?this.opt.rank(vs.values(),d+1):rank([...vs.values()]),epoch:this.epoch};
  if(this.opt.cache!==false){this.vertexMemo.set(key,v)}return v
 }
 error(cs,t){let best=Z;for(let c of cs)for(let ref of this.refs){let vs=this.vertex(c.rows.concat(ref.rows.slice(2*this.d)),c).vs;
  for(let v of vs.values())for(let j=0;j<c.m.O.length;j++){
   let dr=interp(c.m.O[j],c.m.P[j],t).map((x,k)=>x-ref.m.O[j][k]*t[1]);let n=dot(dr,v),e=Q(abs(n),t[1]*v[this.d]);if(cmp(e,best)>0)best=e
  }
 }return best}
 // Pre-collapse normalized distinct pairs before combination enumeration. Both signs represent same event hyperplane.
 events(A,B,R,seen){
  for(let k of [this.d,this.d+1]){
   let unique=new Map();
   for(let i=0;i<A.length;i++){let p=canonPair(A[i].slice(0,k),B[i].slice(0,k));if(!p)continue;let z=pairKey(p);if(!unique.has(z))unique.set(z,p);else inc(this.stats,'event_row_duplicates')}
   let pairs=[...unique].sort((a,b)=>a[0].localeCompare(b[0]));let mv=pairs.map(([k,p])=>p[0].some((x,i)=>x!==p[1][i]));
   let ids=pairs.map(([z])=>this.rowId('event'+k+':'+z));
   for(let I of G.adaptive(pairs.map(x=>x[1]),k,k,this.stats,'event')){
    if(!I.some(i=>mv[i])){inc(this.stats,'static_combinations_skipped');continue}
    let key=k+':'+I.map(i=>ids[i]).join(',');if(seen.has(key)){inc(this.stats,'within_ray_minor_hits');continue}seen.add(key);
    let rt;if(this.minorMemo.has(key)){rt=this.minorMemo.get(key).root;inc(this.stats,'cross_ray_minor_hits')}
    else{let a=det(I.map(i=>pairs[i][1][0])),b=det(I.map(i=>pairs[i][1][1]));inc(this.stats,'minor_evals');rt=a!==b?root(a,b):null;if(rt&&(cmp(rt,Z)<=0||cmp(rt,ONE)>=0))rt=null;this.minorMemo.set(key,{root:rt,epoch:this.epoch})}
    if(rt)R.set(str(rt),rt)
   }
  }
 }
 // Feasible vertex trajectories under subset combinations. Geometry identity only, not output values.
 trajectories(A,B,limit,lo=Z){
  let oriented=new Map(),basis=new Map(),d=this.d;
  for(let i=0;i<A.length;i++){let o=canonPair(A[i],B[i],true);if(!o)continue;oriented.set(pairKey(o),o);
   let p=canonPair(A[i],B[i]);if(!p[0].slice(0,d).some(Boolean)&&!p[1].slice(0,d).some(Boolean))continue;
   basis.set(pairKey(p),p)
  }
  let all=[...oriented].sort((a,b)=>a[0].localeCompare(b[0])),bs=[...basis].sort((a,b)=>a[0].localeCompare(b[0])),gkey=d+':'+all.map(x=>x[0]).join('|')+'@'+str(lo)+':'+str(limit);
  inc(this.stats,'trajectory_requests');
  if(this.trajectoryMemo.has(gkey)){inc(this.stats,'trajectory_hits');return this.trajectoryMemo.get(gkey)}
  let T=[],n0=binom(A.length,d),n1=binom(bs.length,d);inc(this.stats,'combination_upper',n0);inc(this.stats,'combination_reduced',n1);
  // Adaptive prefix feasibility: a nonnegative sum of constraints is necessary.
  // Its box maximum is convex in t, so strict negativity at both ends excludes the whole prefix.
  let evaluated=all.map(([,p])=>[interp(p[0],p[1],lo),interp(p[0],p[1],limit)]),mx=r=>r[d]+r.slice(0,d).reduce((s,x)=>s+abs(x),0n);
  for(let [a,b] of evaluated)if(mx(a)<0n&&mx(b)<0n){inc(this.stats,'trajectory_infeasible_templates');this.trajectoryMemo.set(gkey,T);return T}
  if(binom(bs.length,d)>100)for(let i=0;i<evaluated.length;i++)for(let j=i+1;j<evaluated.length;j++){
   let a=evaluated[i][0].map((x,k)=>x+evaluated[j][0][k]),b=evaluated[i][1].map((x,k)=>x+evaluated[j][1][k]);
   inc(this.stats,'pair_constraints_tested');
   if(mx(a)<0n&&mx(b)<0n){inc(this.stats,'pair_infeasible_templates');this.trajectoryMemo.set(gkey,T);return T}
  }
  // Drop hyperplanes that cannot be tight anywhere in the prefix. Keep oriented inequalities.
  const usable=bs.filter(([,p])=>G.mayTight(p,limit,d,lo));inc(this.stats,'basis_inactive_rows',bs.length-usable.length);inc(this.stats,'basis_upper_after_tight',binom(usable.length,d));
  const ids=usable.map(([key])=>this.rowId(key));
  for(let I of G.adaptive(usable.map(x=>x[1]),d,d,this.stats,'basis',limit)){
   let k=d+':'+I.map(i=>ids[i]).join(','),v=this.bases.get(k);
   if(v){inc(this.stats,'cofactor_hits')}
   else{
    let p0,p1;if(this.opt.cofactor){let q=this.opt.cofactor(I.map(i=>usable[i][1]),d);({p0,p1}=q);inc(this.stats,'reduced_basis_calls');inc(this.stats,'reduced_matrix_order_sum',q.reduced)}else{p0=cofactor(I.map(i=>usable[i][1][0]),d);p1=cofactor(I.map(i=>usable[i][1][1]),d)}v={p0,p1};inc(this.stats,'cofactor_builds');
    if(this.opt.check){let pm=cofactor(I.map(i=>usable[i][1][0].map((x,j)=>x+usable[i][1][1][j])),d);assert(pm.every((z,j)=>z===(p0[j]+p1[j])*2n**BigInt(d-1)),'affine cofactors')}
    this.bases.set(k,v)
   }
   let {p0,p1}=v;if(!p0[d]&&!p1[d]){inc(this.stats,'singular_bases');continue}
   for(let s of [1n,-1n]){
    let I0=constrain(interval(lo,limit),s*p0[d],s*p1[d],true);if(!I0)continue;
    for(let [,p] of all){
     let a=dot(p[0],p0),b=dot(p[1],p1);if(this.opt.check){let mm=p[0].map((x,i)=>x+p[1][i]),pp=p0.map((x,i)=>x+p1[i]);assert(dot(mm,pp)===2n*(a+b),'affine augmented determinant')}
     inc(this.stats,'feasibility_inequalities');I0=constrain(I0,s*a,s*b);if(!I0)break
    }
    if(I0){T.push({p0,p1,I:I0,s});inc(this.stats,'feasible_trajectories')}
    else inc(this.stats,'infeasible_orientations');
   }
  }
  this.trajectoryMemo.set(gkey,T);return T
 }
 ask(N,e,t,skipEndpoint=false){
  this.reset(N);let delta=e.delta===undefined?-(e.j===-1?N[e.l].b[e.i]:N[e.l].W[e.i][e.j]):BigInt(e.delta),key=[e.l,e.i,e.j,delta.toString()].join(',');
  let ray=this.rays.get(key);if(!ray){let bad=skipEndpoint?null:this.rejectEndpoint(N,e,t,false);if(bad!==null)return {accepted:false,reason:'endpoint margin',witness:bad};ray=new Ray(this,N,e);this.rays.set(key,ray);inc(this.stats,'ray_builds')}else inc(this.stats,'ray_hits');
  return ray.decide(t)
 }
}
class Ray extends P.Ray{
 constructor(E,N,e){super(E,N,e);this.geometry=null;this.peakMemo=new G.BoundedCache(12,12,()=>1);this.cellMemo=new G.BoundedCache(8,200000,v=>1+v.reduce((n,c)=>n+c.vs.size*(E.d+2),0));}
 templates(){if(!this.T)this.T=G.movingTemplates(this.N,this.E.d,this.e,this.margin().t,this.E.stats);return this.T}
 // Build once for topology up to exact margin bound; vertex geometry evaluated by interpolation.
 topology(){
  if(this.G)return this.G;let E=this.E,d=E.d,limit=this.margin().t;
  if(this.e.l===this.N.length-1||cmp(limit,Z)===0){this.G={t:limit,closed:true};return this.G}
  this.geometry=this.templates().map(m=>({m,T:E.trajectories(m.A,m.B,limit)})).filter(x=>x.T.length);
  assert(S.graph(this.cells(Z),d)===E.G,'invalid start graph');
  // Conservative complete event set retained (all original minor roots, deduplicated before combinations).
  for(let {m} of this.geometry)E.events(m.A,m.B,this.roots,this.seen);
  let R=[...new Map([...this.roots].filter(([,t])=>cmp(t,limit)<=0).concat([[str(limit),limit]])).values()].sort(cmp);
  for(let i=1;i<R.length;i++){inc(E.stats,'graph_probes',2);
   if(S.graph(this.cells(mid(R[i-1],R[i])),d)!==E.G){this.G={t:R[i-1],closed:true};return this.G}
   if(S.graph(this.cells(R[i]),d)!==E.G){this.G={t:R[i],closed:false};return this.G}
  }this.G={t:limit,closed:true};return this.G
 }
 cells(t){
  if(!this.geometry)return super.cells(t);
  let k=str(t);if(this.cellMemo.has(k)){inc(this.E.stats,'ray_cell_hits');return this.cellMemo.get(k)}
  let E=this.E,d=E.d,cs=[];
  for(let {m,T} of this.geometry){
   let rows=S.rowAt(m,t);if(m.bits.some((z,i)=>z&&rows[2*d+i].every(x=>x===0n)))continue;
   let vs=new Map();for(let {p0,p1,I} of T)if(contains(I,t)){let v=point(interp(p0,p1,t));assert(v[d]>0n);vs.set(keyr(v),v);inc(E.stats,'kinetic_vertex_evals')}
   if(rank([...vs.values()])===d+1)cs.push({m,rows,vs})
  }
  this.cellMemo.set(k,cs);return cs
 }
 functional(query=null,onlyPeak=false){
  if(this.F&&!onlyPeak)return this.F;let E=this.E,d=E.d,limit=onlyPeak?query:P.capMin(this.margin(),this.topology()).t;
  let cap=limit,best=Z,end=Z,pieces=0;
  // Every feasible template produces the true network value, including lower-dimensional boundary pieces.
  // Reference full-dimensional closures cover the entire box.
  let templates=this.geometry??this.templates().map(m=>({m,T:E.trajectories(m.A,m.B,limit)})).filter(x=>x.T.length);
  for(let {m,T:mv} of templates){let mb=movingBounds(mv,d);
   for(let ix=0;ix<E.refs.length;ix++){
    let ref=E.refs[ix];inc(E.stats,'overlay_pairs');
    if(disjoint(mb,E.refBounds[ix])){inc(E.stats,'overlay_box_vetoes');continue}
    let fixed=ref.rows.slice(2*d);if(cmp(cap,limit)<0)inc(E.stats,'shrunk_prefix_requests');
    let T=E.trajectories(m.A.concat(fixed),m.B.concat(fixed),cap);
   for(let v of T){
    for(let j=0;j<m.O.length;j++){
     let n0=dot(m.O[j].map((x,k)=>x-ref.m.O[j][k]),v.p0),n1=dot(m.P[j].map((x,k)=>x-ref.m.O[j][k]),v.p1);
     if(E.opt.check){let a=m.O[j].map((x,k)=>x+m.P[j][k]-2n*ref.m.O[j][k]);assert(dot(a,v.p0.map((x,k)=>x+v.p1[k]))===2n*(n0+n1),'output numerator affine')}
     pieces++;
     if(query&&cmp(v.I.lo,query)<=0){
      let hi=cmp(v.I.hi,query)<0?v.I.hi:query;
      for(let u of [v.I.lo,hi]){let q=ratioAt(n0,n1,v.p0[d],v.p1[d],u,v.s);if(q[0]<0n)q=Q(-q[0],q[1]);if(cmp(q,best)>0)best=q}
      if(contains(v.I,query)){let q=ratioAt(n0,n1,v.p0[d],v.p1[d],query,v.s);if(q[0]<0n)q=Q(-q[0],q[1]);if(cmp(q,end)>0)end=q}
     }
     if(onlyPeak)continue;
     for(let s of [1n,-1n]){
      let a=v.s*(s*n0*E.budget[1]-v.p0[d]*E.budget[0]),b=v.s*(s*n1*E.budget[1]-v.p1[d]*E.budget[0]);
      let l=affineAt(a,b,v.I.lo),h=affineAt(a,b,v.I.hi);
      // Signed numerator >0 iff violating on the oriented interval. Open endpoints treated by their limit.
      if(l>0n){if(cmp(v.I.lo,cap)<0){cap=v.I.lo;inc(E.stats,'functional_cap_shrinks')}}
      else if(h>0n){let x=root(a,b);if(cmp(x,cap)<0){cap=x;inc(E.stats,'functional_cap_shrinks')}}
     }
    }
   }
  }
  }
  inc(E.stats,'functional_vertex_components',pieces);inc(E.stats,'streamed_components',pieces);
  if(query&&cmp(query,cap)<=0)this.peakMemo.set(str(query),{peak:best,endpoint:end});
  if(!onlyPeak)this.F={t:cap,closed:true};return this.F
 }
 directPeak(t){let r=this.peakMemo.get(str(t));if(!r){inc(this.E.stats,'stream_peak_recomputations');this.functional(t,true);r=this.peakMemo.get(str(t));assert(r,'peak recompute')}return r}
 decide(t){
  for(let [name,f] of [['margin',()=>this.margin()],['topology',()=>this.topology()],['functional',()=>this.functional(t)]]){
   let cap=f();if(!P.allowed(cap,t)){inc(this.E.stats,'prefix_reject_'+name);return {accepted:false,reason:'kinetic '+name,cap:str(cap.t),closed:cap.closed}}
  }
  const cap=P.capMin(P.capMin(this.M,this.G),this.F),{peak,endpoint}=this.directPeak(t);
  assert(cmp(peak,this.E.budget)<=0);assert(cmp(endpoint,peak)<=0);
  if(this.E.opt.check)assert.equal(str(endpoint),str(this.error(t)));
  return {accepted:true,reason:'accepted',cap:str(cap.t),closed:cap.closed,peak:str(peak),endpointError:str(endpoint)}
 }
}
module.exports={Engine,Ray,rankRef,contains,constrain,interval,clip,boxVertices,canonPair,point,ratioAt};
