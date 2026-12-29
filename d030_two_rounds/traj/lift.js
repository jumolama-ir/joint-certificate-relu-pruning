'use strict';
// Exact lifted polytope vertex/edge slice for a rank-one row pencil A+t u v^T.
// Q = {(x,z): x in box, |z|<=1, A_i xbar + u_i R z >= 0},  R >= max |v*xbar|.
// The slice R z = t v*xbar projects bijectively onto P(t). Every vertex of
// a hyperplane section of a bounded polytope is a vertex on the plane or a cut edge.
const S=require('./solver'),B=require('./branch'),G=require('./geometry'),C=require('./fastclip'),K=require('./kinetic'),assert=require('node:assert/strict');
const {Q,str,cmp,dot,gcd,rank,choose,interp}=S,Z=Q(0n),ONE=Q(1n);
const ER=require('./exactrank');
const inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
const abs=x=>x<0n?-x:x;
const keys=v=>v.join(',');
const normal=r=>{let g=r.reduce(gcd,0n);return g?r.map(x=>x/g):r};
function* originalEdges(V,H,D,st){
 // Group vertices by common independent (D-1)-row active sets. Each such
 // face is an edge with two endpoints, even if Q has lower affine dimension.
 let N=S.uniqueRows(H).filter(r=>r.slice(0,D).some(Boolean)),index=new Map();
 for(let [k,v] of V){let ids=[];for(let j=0;j<N.length;j++)if(dot(N[j],v)===0n)ids.push(j);
  for(let I of choose(ids.length,D-1)){let J=I.map(i=>ids[i]),z=J.join(',');if(!index.has(z))index.set(z,{J,pts:[]});index.get(z).pts.push([k,v]);inc(st,'lift_face_keys')}
 }
 let refs=0;for(let x of index.values())refs+=x.pts.length;st.edge_index_keys_peak=Math.max(st.edge_index_keys_peak||0,index.size);st.edge_index_refs_peak=Math.max(st.edge_index_refs_peak||0,refs);
 let seen=new Set();
 for(let {J,pts} of index.values())if(pts.length>=2){
  // Skip degenerate dependent subsets; otherwise there can be exactly 2 vertices.
  inc(st,'lift_face_rank_tests');if(ER.normals(J.map(i=>N[i]),D)!==D-1)continue;
  assert(pts.length===2,'an edge can have only two vertices');let key=pts[0][0]+'|'+pts[1][0];if(seen.has(key))continue;seen.add(key);inc(st,'lift_edges');yield [pts[0][1],pts[1][1]]
 }
}
function* pilotEdges(V,H,D,st,side,mode){
 // Group vertices by common independent (D-1)-row active sets. Each such
 // face is an edge with two endpoints, even if Q has lower affine dimension.
 let N=S.uniqueRows(H).filter(r=>r.slice(0,D).some(Boolean)),index=new Map(),active=new Map();
 for(let [k,v] of V){let ids=[];for(let j=0;j<N.length;j++)if(dot(N[j],v)===0n)ids.push(j);
  active.set(k,ids);
  for(let I of choose(ids.length,D-1)){let J=I.map(i=>ids[i]),z=J.join(',');if(!index.has(z))index.set(z,{J,pts:[]});index.get(z).pts.push([k,v]);inc(st,'lift_face_keys')}
 }
 let refs=0;for(let x of index.values())refs+=x.pts.length;st.edge_index_keys_peak=Math.max(st.edge_index_keys_peak||0,index.size);st.edge_index_refs_peak=Math.max(st.edge_index_refs_peak||0,refs);
 let seen=new Set();
 for(let {J,pts} of index.values())if(pts.length>=2){
  // Skip degenerate dependent subsets; otherwise there can be exactly 2 vertices.
  if(pts.length!==2 && mode.includes('P'))continue;
  if(pts.length===2 && mode.includes('P')){
    const [[ak,a],[bk,b]]=pts,key=ak+'|'+bk;
    if(seen.has(key))continue;seen.add(key);
    if(side && side.get(ak)!==0 && side.get(ak)===side.get(bk)){inc(st,'lift_same_side_pairs');continue}
    let ids=new Set(active.get(bk));
    inc(st,'lift_face_rank_tests');
    if(ER.normals(active.get(ak).filter(i=>ids.has(i)).map(i=>N[i]),D)!==D-1)continue;
    inc(st,'lift_edges');yield [a,b];continue;
  }
  if(pts.length===2 && side && side.get(pts[0][0])!==0 && side.get(pts[0][0])===side.get(pts[1][0])){inc(st,'lift_same_side_faces');continue}
  inc(st,'lift_face_rank_tests');if(ER.normals(J.map(i=>N[i]),D)!==D-1)continue;
  assert(pts.length===2,'an edge can have only two vertices');let key=pts[0][0]+'|'+pts[1][0];if(seen.has(key))continue;seen.add(key);inc(st,'lift_edges');yield [pts[0][1],pts[1][1]]
 }
}
const STREAM=require('./edge-stream'),HY=require('./hybrid'),A28=require('./adaptive'),C29=require('./compact');
function* edges(V,H,D,st,side,mode=process.env.D026_MODE||'TSC'){
 if(C29.enabled()&&mode.includes('T'))yield* C29.edges(V,H,D,st,side,false);
 else if(A28.edgeEnabled()&&mode.includes('T'))yield* A28.edges(V,H,D,st,side,false);
 else if((process.env.D027_MODE||'HCR').includes('H')&&mode.includes('T'))yield* HY.edges(V,H,D,st,side,false);
 else if(mode==='B')yield* originalEdges(V,H,D,st);
 else if(mode.includes('T'))yield* STREAM.edges(V,H,D,st,side,false);
 else yield* pilotEdges(V,H,D,st,side,mode);
}
function trajectories(A,Bs,d,lo,hi,st,check=false){
 let diff=A.map((a,i)=>Bs[i].map((x,j)=>x-a[j])),v=diff.find(r=>r.some(Boolean));
 // Static case: no extra dimension, exact static clipping.
 if(!v){
  let H=S.box(d),V=K.boxVertices(d),seen=new Set(H.map(keys));
  for(let r of S.uniqueRows(A)){if(seen.has(keys(r)))continue;V=C.clip(V,H,r,d,st);if(!V.size)break;H.push(r);seen.add(keys(r))}
  inc(st,'lift_static_calls');inc(st,'lift_static_vertices',V.size);return [...V.values()].map(p=>({p0:p,p1:p,I:B.interval(lo,hi),s:1n}))
 }
 v=normal(v);let j=v.findIndex(Boolean),u=diff.map(r=>{assert(r[j]%v[j]===0n,'integer rank-one scale');let a=r[j]/v[j];assert(r.every((x,k)=>x===a*v[k]),'rank-one lift precondition');return a});
 let R=v.reduce((n,x)=>n+abs(x),0n),D=d+1,build0=performance.now(),mode=process.env.D026_MODE||'TSC';
 let H=S.box(D),V=K.boxVertices(D),seen=new Set(H.map(keys));let T=[],dedup=new Set();
 let rows=A.map((a,i)=>a.slice(0,d).concat(u[i]*R,a[d]));
 // Static constraints (not moving) cut first. Sorting is a deterministic cost-only decision.
 rows=S.uniqueRows(rows).sort((a,b)=>Number(!!a[d])-Number(!!b[d]));
 for(let r of rows){if(seen.has(keys(r)))continue;V=C.clip(V,H,r,D,st);H.push(r);seen.add(keys(r));if(!V.size)break}
 inc(st,'lift_build_ms',performance.now()-build0);inc(st,'lift_calls');inc(st,'lift_vertices',V.size);if(!V.size)return T;
 const project=w=>w.slice(0,d).concat(w[D]),h=w=>[R*w[d],R*w[d]-dot(v,project(w))];
 function emit(p0,p1,I,s){
  if(!I)return;
  let z=keys(p0)+';'+keys(p1)+'@'+str(I.lo)+':'+str(I.hi)+':'+I.lc+I.hc;
  if(!dedup.has(z)){if(check)for(let t of [I.lo,S.mid(I.lo,I.hi),I.hi])if(B.contains(I,t)){
   let p=B.point(interp(p0,p1,t));assert(p[d]>0n);
   for(let i=0;i<A.length;i++)assert(dot(interp(A[i],Bs[i],t),p)>=0n,'lifted projection feasibility')
  }dedup.add(z);T.push({p0,p1,I,s});inc(st,'lift_trajectories')}
 }
 // D030-T: index immutable vertices once; evaluate coefficients once, reject
 // empty intervals before allocating or reducing entire homogeneous vectors.
 // Positive scaling of the denominator leaves strict feasibility unchanged.
 if(C29.incremental()&&mode.includes('T')&&process.env.D030_TRAJ!=='0'&&V.size<=65536){
  const W=[...V.values()],aa=new Array(W.length),bb=new Array(W.length);
  const side=mode.includes('S')?new Int8Array(W.length):null;
  for(let i=0;i<W.length;i++){
   let w=W[i],a=R*w[d],z=v[d]*w[D];for(let k=0;k<d;k++)if(v[k])z+=v[k]*w[k];
   let b=a-z;aa[i]=a;bb[i]=b;
   if(!a&&!b){let p=project(w);emit(p,p,B.interval(lo,hi),1n)}
   else if(a!==b){let t=Q(-a,b-a);if(cmp(t,lo)>=0&&cmp(t,hi)<=0){let p=project(w);emit(p,p,B.interval(t,t),1n)}}
   if(side){let g=a*lo[1]+(b-a)*lo[0],f=a*hi[1]+(b-a)*hi[0];side[i]=g>0n&&f>0n?1:g<0n&&f<0n?-1:0}
  }
  inc(st,'d030t_vertex_evals',W.length);let slice0=performance.now();
  for(let [i,j] of C29.indexedEdges(W,H,D,st,side)){
   let a=aa[i],b=bb[i],c=aa[j],e=bb[j],x=W[i],y=W[j];
   let den0=a*y[D]-c*x[D],den1=b*y[D]-e*x[D];
   let p0=null,p1=null;inc(st,'d030t_edges');
   for(let sign of [1n,-1n]){
    let I=B.constrain(B.interval(lo,hi),sign*a,sign*b);if(!I)continue;
    I=B.constrain(I,-sign*c,-sign*e);if(!I)continue;
    I=B.constrain(I,sign*den0,sign*den1,true);if(!I)continue;
    if(!p0){
     p0=new Array(d+1);p1=new Array(d+1);let g=0n;
     for(let k=0;k<d;k++){p0[k]=a*y[k]-c*x[k];p1[k]=b*y[k]-e*x[k]}
     p0[d]=den0;p1[d]=den1;
     for(let p of [p0,p1]){for(let z of p){g=gcd(g,z);if(g===1n)break}if(g===1n)break}
     assert(g>0n,'strict denominator implies nonzero joint vector');
     if(g>1n)for(let k=0;k<=d;k++){p0[k]/=g;p1[k]/=g}
     inc(st,'d030t_vector_builds');
    }
    emit(p0,p1,I,sign);
   }
   if(!p0)inc(st,'d030t_vector_avoids');
  }
  inc(st,'lift_slice_ms',performance.now()-slice0);return T
 }
 for(let w of V.values()){
  let [a,b]=h(w),p=project(w);
  if(!a&&!b)emit(p,p,B.interval(lo,hi),1n);
  else if(a!==b){let t=Q(-a,b-a);if(cmp(t,lo)>=0&&cmp(t,hi)<=0)emit(p,p,B.interval(t,t),1n)}
 }
 // A vertex may be represented by a lifted edge that lies entirely in the
 // slicing plane at an event; its endpoints were already included above.
 let slice0=performance.now(),side;
 if(mode.includes('S')){side=new Map();for(let [key,w] of V){let [a,b]=h(w),run=t=>a*t[1]+(b-a)*t[0],g=run(lo),f=run(hi);side.set(key,g>0n&&f>0n?1:g<0n&&f<0n?-1:0)}}
 for(let [U,W] of edges(V,H,D,st,side,mode)){
  let [a,b]=h(U),[c,e]=h(W),x=project(U),y=project(W);
  let p0=y.map((z,j)=>a*z-c*x[j]),p1=y.map((z,j)=>b*z-e*x[j]);
  // Simplify homogeneous pair by a positive joint gcd to avoid huge integers.
  let g=p0.concat(p1).reduce(gcd,0n);if(!g)continue;p0=p0.map(z=>z/g);p1=p1.map(z=>z/g);
  for(let s of [1n,-1n]){
   let I=B.constrain(B.interval(lo,hi),s*a,s*b);if(!I)continue;
   I=B.constrain(I,-s*c,-s*e);if(!I)continue;
   I=B.constrain(I,s*p0[d],s*p1[d],true);if(I)emit(p0,p1,I,s)
  }
 }
 inc(st,'lift_slice_ms',performance.now()-slice0);return T
}
module.exports={trajectories,edges};
