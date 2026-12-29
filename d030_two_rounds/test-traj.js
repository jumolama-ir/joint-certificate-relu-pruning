'use strict';
const assert=require('node:assert/strict'),S=require('./core/solver'),B=require('./core/branch'),R=require('./core/lift'),T=require('./traj/lift');
const {Q,mid,interp,str}=S,Z=Q(0n),ONE=Q(1n);Object.assign(process.env,{D026_MODE:'TSC',D027_MODE:'B',D028_MODE:'B',D029_MODE:'C',D030_CORE:'1',D030_TRAJ:'1'});
let instances=0,probeChecks=0,trajectoryChecks=0,stats={};
function test(A,E,d,lo,hi,independent){
 let a=R.trajectories(A,E,d,lo,hi,{},true),b=T.trajectories(A,E,d,lo,hi,stats,true);
 assert.deepEqual(b,a);instances++;trajectoryChecks+=a.length;
 if(independent) for(let t of [lo,mid(lo,hi),hi]){
  let V=S.vertices(A.map((r,i)=>interp(r,E[i],t)),d);
  let W=new Set(b.filter(x=>B.contains(x.I,t)).map(x=>B.point(interp(x.p0,x.p1,t)).join(',')));
  assert.deepEqual([...W].sort(),[...V.keys()].sort());probeChecks++;
 }
}
for(let d of [2,3,4,5,9,10,11,12]){
 const r=Array(d+1).fill(0n);r[0]=-2n;r[1]=-2n;
 const b=r.slice();b[d]=1n;
 for(let [lo,hi] of (d<=5?[[Z,ONE],[Q(1n,5n),Q(4n,5n)],[Q(1n,2n),Q(1n,2n)]]:[[Q(1n,5n),Q(4n,5n)]])){
   test(S.box(d).concat([r]),S.box(d).concat([b]),d,lo,hi,d<=5);
 }
}
for(let d of [2,3,4]) {
 let G=2n**151n+123n,r=Array(d+1).fill(0n);r[0]=G;r[d]=-G;
 let b=r.slice();b[d]=G;test(S.box(d).concat([r]),S.box(d).concat([b]),d,Z,ONE,true);
}
console.log(JSON.stringify({instances,probeChecks,trajectoryChecks,stats},null,2));
