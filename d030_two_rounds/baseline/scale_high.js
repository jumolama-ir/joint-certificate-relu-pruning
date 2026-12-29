'use strict';
// Controlled all-active ReLU chains: two repeated paired timings across d=2...6 and depths 2,4.
const S=require('./solver'),P=require('./prefix'),K=require('./kinetic'),B=require('./local'),fs=require('fs'),assert=require('node:assert/strict');
let d=+process.argv[2],depth=+process.argv[3],mode=process.argv[4],out=process.argv[5];
let N=[{W:[Array.from({length:d},()=>1n)],b:[BigInt(d+2)]},...Array.from({length:depth-1},()=>({W:[[1n]],b:[1n]})),{W:[[2n],[0n]],b:[0n,-2n]}];
let e={l:0,i:0,j:0,delta:'-2'},budget=S.Q(3n),qs=[S.Q(1n,4n),S.Q(1n,2n),S.Q(3n,4n),S.Q(1n)];
let start=performance.now(),E=new (mode==='local'?B.Engine:K.Engine)(N,d,[],budget,{cache:true}),rows=qs.map(t=>E.ask(N,e,t)),ms=performance.now()-start;
assert.deepEqual(rows.map(r=>r.accepted),[true,true,true,false]);assert.equal(rows[2].peak,'3/1');
fs.writeFileSync(out,JSON.stringify({d,depth,mode,ms,rows,stats:E.stats},null,2));console.log(d,depth,mode,ms);
