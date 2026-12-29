'use strict';
const S=require('./solver'),B=require('./branch'),G=require('./geometry'),C=require('./fastclip'),L=require('./local'),I=require('./lift'),P=require('./prefix'),assert=require('node:assert/strict'),fs=require('fs');
const {Q,str,cmp,mid,interp}=S,Z=Q(0n),ONE=Q(1n);
let tests=0,geometryTests=0,paths=0,stats={};
for(let d=1;d<=5;d++)for(let seed of [11,19,31,47,59]){
 let N=S.mk(d,d>=4?[1,1]:[2,2],seed),e={l:seed%2,i:0,j:seed%3===0?-1:0,delta:'4'},T=S.make(N,d,e),u=G.movingTemplates(N,d,e,ONE,{});
 for(let m of u){
  let tr=I.trajectories(m.A,m.B,d,Z,ONE,stats,true),roots=new Map([[str(Z),Z],[str(ONE),ONE]]);
  for(let t of tr)for(let q of [t.I.lo,t.I.hi])roots.set(str(q),q);
  // Independent original complete minor event set; test every event and open interval.
  S.events(m.A,m.B,d,roots,{minors:0});let R=[...roots.values()].sort(cmp),probes=R.concat(R.slice(1).map((x,j)=>mid(R[j],x)));
  for(let t of probes){let w=S.vertices(S.rowAt(m,t),d),v=new Map();for(let r of tr)if(B.contains(r.I,t)){let p=B.point(interp(r.p0,r.p1,t));v.set(p.join(','),p)}assert.deepEqual([...v.keys()].sort(),[...w.keys()].sort(),JSON.stringify({d,seed,mask:m.mask,t:str(t)}));geometryTests++}tests++
 }
}
for(let d of [2,3,4,5,6])for(let seed of [19,31,47]){
 let N=S.mk(d,d>=4?[1,1]:[2,1],seed),e={l:0,i:0,j:0,delta:'4'},A=new L.Engine(N,d,[],Q(30n),{check:true,lift:true}),F=new B.Engine(N,d,[],Q(30n),{check:true});
 for(let t of [Q(1n,4n),Q(1n,2n),ONE]){let a=A.ask(N,e,t),b=F.ask(N,e,t);assert.equal(a.accepted,b.accepted);if(a.accepted){assert.equal(a.peak,b.peak);assert.equal(a.endpointError,b.endpointError)}if(a.reason===b.reason&&a.cap){assert.equal(a.cap,b.cap);assert.equal(a.closed,b.closed)}paths++}
}
fs.writeFileSync(process.argv[2],JSON.stringify({templates:tests,geometryTests,paths,stats},null,2));console.log({tests,geometryTests,paths});
