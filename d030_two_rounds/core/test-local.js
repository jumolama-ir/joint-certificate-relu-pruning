'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),S=require('./solver'),P=require('./prefix'),K=require('./local');
const cases=[], stats=[];
function check(N,d,e,budget,points,queries,ref=N){
 let E=new K.Engine(ref,d,points,budget,{check:true});
 let rows=[];
 for(let t of queries){
  const u=BigInt(e.delta)*t[0];assert(u%t[1]===0n);
  const e2={...e,delta:String(u/t[1])};
  const base=S.run(N,d,e2,budget,points,{fast:true,reference:ref}),fresh=E.ask(N,e,t);
  assert.equal(fresh.accepted,base.accepted,JSON.stringify({d,e,t:S.str(t),base,fresh}));
  if(fresh.accepted){assert.equal(fresh.peak,base.peak);assert.equal(fresh.endpointError,base.endpointError)}
  rows.push({t:S.str(t),baseline:base.accepted,direct:fresh.accepted,peak:fresh.peak??null,cap:fresh.cap??null,closed:fresh.closed??null,reason:fresh.reason});
 }
 return {d,queries:rows,stats:E.stats}
}
for(let d of [2,3,4])for(let seed of [13,19,31,43]){
 const N=S.mk(d,d===4?[1,1]:[2,1],seed),points=[{n:Array(d).fill(0n),d:1n},{n:Array(d).fill(1n),d:2n},{n:Array.from({length:d},(_,j)=>j%2?1n:-1n),d:1n}];
 for(let e of [{l:0,i:0,j:0,delta:'4'},{l:N.length-1,i:0,j:-1,delta:'-4'}]){
  let r=check(N,d,e,S.Q(1n),points,[S.Q(1n,4n),S.Q(1n,2n),S.Q(1n)]);r.seed=seed;r.edit=e;cases.push(r); console.log(d,seed,e.l,r.queries.map(x=>x.direct));
 }
}
let N=[{W:[[2n]],b:[0n]},{W:[[1n],[0n]],b:[0n,0n]}];
let cross=check(N,1,{l:0,i:0,j:0,delta:'-2'},S.Q(1n),[],[S.Q(1n,2n),S.Q(1n)]);
assert.equal(cross.queries[0].cap,'1/2');assert.equal(cross.queries[0].closed,true);assert.equal(cross.queries[1].direct,false);
let G=[{W:[[2n]],b:[-1n]},{W:[[1n],[0n]],b:[0n,-1n]}];
let graph=check(G,1,{l:0,i:0,j:0,delta:'-2'},S.Q(100n),[],[S.Q(1n,2n),S.Q(1n)]);
assert.equal(graph.queries[0].cap,'1/2');assert.equal(graph.queries[0].closed,false);
let tie=[{W:[[1n]],b:[0n]},{W:[[0n],[1n],[1n]],b:[0n,0n,0n]}];
let margin=check(tie,1,{l:0,i:0,j:0,delta:'-1'},S.Q(100n),[{n:[1n],d:1n}],[S.Q(1n)]);
assert.equal(margin.queries[0].direct,false);
let V=[{W:[[2n]],b:[0n]},{W:[[1n],[-1n]],b:[-1n,1n]},{W:[[1n,1n],[0n,0n]],b:[0n,0n]}];
let interior=check(V,1,{l:0,i:0,j:0,delta:'-2'},S.Q(100n),[{n:[1n],d:1n}],[S.Q(1n,2n),S.Q(1n)]);
assert.equal(interior.queries[1].direct,false);
// A deliberately different reference after an accepted edit (cross-state anchored cumulative).
let R=[{W:[[1n,1n]],b:[3n]},{W:[[1n],[0n]],b:[10n,0n]}],E=new K.Engine(R,2,[],S.Q(1n),{check:true}),a={l:0,i:0,j:0,delta:'-1'},b={l:0,i:0,j:1,delta:'-1'};
let first=E.ask(R,a,S.Q(1n));assert(first.accepted);let cur=P.mutate(R,a);
let second=E.ask(cur,b,S.Q(1n));assert(!second.accepted);
let cumulative={first,second,stats:E.stats};
// Five-dimensional, four-hidden-layer all-active chain: exact half-ray cap.
let D5=[{W:[[2n,0n,0n,0n,0n]],b:[3n]},{W:[[1n]],b:[0n]},{W:[[1n]],b:[0n]},{W:[[1n]],b:[0n]},{W:[[1n],[0n]],b:[0n,0n]}];
let five=check(D5,5,{l:0,i:0,j:0,delta:'-2'},S.Q(1n),[],[S.Q(1n,2n),S.Q(1n)]);
assert.equal(five.queries[0].cap,'1/2');assert.equal(five.queries[1].direct,false);
// Cache identity is geometry-only (raw row pairs), so a changed output bias may
// reuse determinant roots/vertices but must re-evaluate the functional value.
let R3=[{W:[[1n,1n,0n]],b:[3n]},{W:[[1n],[0n]],b:[0n,0n]}],C=new K.Engine(R3,3,[],S.Q(10n),{check:true}),h={l:0,i:0,j:0,delta:'-1'},o={l:1,i:0,j:-1,delta:'1'};
let q1=C.ask(R3,h,S.Q(1n)),ob=C.ask(R3,o,S.Q(1n)),newR=P.mutate(R3,o),q2=C.ask(newR,h,S.Q(1n));
assert(q1.accepted&&ob.accepted&&q2.accepted);assert.equal(q1.peak,'1/1');assert.equal(q2.peak,'2/1');assert((C.stats.cofactor_hits||0)>0);assert((C.stats.trajectory_hits||0)>0);
let cacheReuse={before:q1,outputEdit:ob,after:q2,stats:C.stats};
let capTie=P.pointCap(tie,{l:0,i:0,j:0,delta:'-1'},P.targets(tie,[{n:[1n],d:1n}])[0]);assert.equal(S.str(capTie.t),'1/1');assert.equal(capTie.closed,false);
let strictTie={cap:S.str(capTie.t),closed:capTie.closed};
fs.writeFileSync(process.argv[2],JSON.stringify({cases,analytic:{cross,graph,margin,interior,cumulative,five,cacheReuse,strictTie}},null,2));
