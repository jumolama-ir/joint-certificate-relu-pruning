'use strict';
const S=require('./solver'),P=require('./prefix'),B=require('./branch'),G=require('./geometry'),L=require('./local'),C=require('./fastclip'),R=require('./reduced'),K=require('./kinetic'),fs=require('fs'),assert=require('node:assert/strict');
const {Q,str,cmp,interp,det}=S,Z=Q(0n),ONE=Q(1n);
let seed=21991;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>13)%n};const row=d=>Array.from({length:d},()=>BigInt(rnd(7)-3));const cofactor=(a,d)=>Array.from({length:d+1},(_,j)=>(j%2?-1n:1n)*det(a.map(r=>r.filter((_,i)=>j!==i))));
let reduced=0,clipCases=0,localIntervals=0,graphChecks=0,finalChecks=0,cacheReuse=0,splitCases=0;let st={};
for(let d=2;d<=10;d++)for(let i=0;i<25;i++){
 let A=[],B=[],fixed=rnd(d+1),box=S.box(d);
 // shuffled distinct box coordinates and arbitrary rank-one edits
 let js=Array.from({length:d},(_,j)=>j).sort(()=>rnd(3)-1).slice(0,fixed),v=row(d+1);
 for(let j of js){let a=box[2*j+rnd(2)].map(x=>rnd(1)?-x:x);A.push(a);B.push(a)}
 while(A.length<d){let a=row(d+1),u=BigInt(rnd(7)-3);A.push(a);B.push(a.map((x,k)=>x+u*v[k]))}
 let I=Array.from({length:d},(_,j)=>j);for(let j=d-1;j>0;j--){let k=rnd(j+1);[I[j],I[k]]=[I[k],I[j]]}
 A=I.map(j=>A[j]);B=I.map(j=>B[j]);let r=R.cofactor(A.map((a,i)=>[a,B[i]]),d);
 assert.deepEqual(r.p0,cofactor(A,d));assert.deepEqual(r.p1,cofactor(B,d));reduced++
}
for(let d=5;d<=7;d++)for(let i=0;i<6;i++){
 let H=S.box(d),V=K.boxVertices(d),V2=V;
 for(let k=0;k<3;k++){let r=row(d+1);if(k===2&&i%2===0)r=H.at(-1).map(x=>-x);V=C.clip(V,H,r,d,st);V2=K.clip(V2,H,r,d,{});H.push(r);assert.deepEqual([...V.keys()].sort(),[...V2.keys()].sort());clipCases++}
}
for(let d of [2,3,4])for(let j=0;j<8;j++){
 let N=S.mk(d,d===4?[1,2]:[2,2],37+j*13),e={l:j%2,i:0,j:j%3===0?-1:0,delta:'4'},A=new L.Engine(N,d,[],Q(1000n),{check:true}),F=new B.Engine(N,d,[],Q(1000n),{check:true}),b=F.ask(N,e,ONE),a=A.ask(N,e,ONE);
 // Direct prefix decisions/caps must match. For rejected queries compare cap only if same reason.
 assert.equal(a.accepted,b.accepted);if(a.accepted){assert.equal(a.peak,b.peak);assert.equal(a.endpointError,b.endpointError)}if(a.reason===b.reason&&a.cap)assert.equal(a.cap,b.cap);if((A.stats.partition_splits||0)>0)splitCases++;
 let T=S.make(N,d,e);
 for(let lo of [Z,Q(1n,3n),Q(2n,3n)]){
  let hi=Q(lo[0]*3n+lo[1],3n*lo[1]),u=G.movingTemplates(N,d,e,hi,st,lo,C.clip);
  for(let t of [lo,S.mid(lo,hi),hi]){let c=S.cells(T,d,t),z=S.cells(u,d,t);assert.equal(S.graph(c,d),S.graph(z,d));assert.equal(L.fullGraph(c,d),S.graph(c,d));graphChecks++}localIntervals++;
 }
 let best=P.mutate(N,e);let q=L.verifyFinal(N,N,d,[],Q(1000n));assert.equal(str(q.err),'0/1');finalChecks++
}
fs.writeFileSync(process.argv[2],JSON.stringify({reduced,clipCases,localIntervals,graphChecks,finalChecks,splitCases,stats:st},null,2));console.log({reduced,clipCases,localIntervals,graphChecks,finalChecks,splitCases});
