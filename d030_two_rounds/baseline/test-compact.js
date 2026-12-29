'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),S=require('./solver'),K=require('./kinetic'),B=require('./edge-stream'),C=require('./compact'),F=require('./fastclip'),ER=require('./exactrank');
const es=x=>[...x].map(([u,v])=>[u.join(','),v.join(',')].sort().join('|')).sort(),vs=x=>[...x.keys()].sort();
process.env.D026_MODE='TSC';process.env.D027_MODE='B';process.env.D028_MODE='B';process.env.D029_MODE='C';
let poly=0,sets=0,edgeComparisons=0,clips=0,rankTests=0,seed=20261222,degenerate=0;
const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>12)%n};
for(let d=3;d<=10;d++){
 let V=K.boxVertices(d),H=S.box(d);
 for(let t=0;t<4;t++){if(!V.size)break;poly++;if(S.rank([...V.values()])<d+1)degenerate++;
  let side=new Map([...V].map(([k,v])=>{let z=v[0]+2n*v[1]-v[d];return [k,z>0n?1:z<0n?-1:0]}));
  for(let [s,opp] of [[null,false],[side,false],[side,true]]){let b=es(B.edges(V,H,d,{},s,opp));
   for(let m of ['F','C']){process.env.D029_MODE=m;assert.deepEqual(es(C.edges(V,H,d,{},s,opp)),b);sets++;edgeComparisons+=b.length}
  }
  let r=Array.from({length:d+1},()=>BigInt(rnd(7)-3));if(!r.slice(0,d).some(Boolean))r[0]=1n;
  let base=C.withFresh(()=>F.clip(V,H,r,d,{})),next;
  for(let m of ['F','C']){process.env.D029_MODE=m;let a=F.clip(V,H,r,d,{});assert.deepEqual(vs(a),vs(base));clips++;next=a}
  V=next;H.push(r)
 }
 // force affine degeneracy and duplicate/opposite constraints
 let r=Array(d+1).fill(0n);r[0]=1n;H=S.box(d);V=K.boxVertices(d);
 for(let row of [r,r.map(x=>-x)]){let a=C.withFresh(()=>F.clip(V,H,row,d,{})),b=F.clip(V,H,row,d,{});assert.deepEqual(vs(a),vs(b));clips++;V=b;H.push(row)}
 assert(S.rank([...V.values()])<d+1);degenerate++;
 for(let m of ['F','C']){process.env.D029_MODE=m;let b=es(B.edges(V,H,d,{}));assert.deepEqual(es(C.edges(V,H,d,{})),b);edgeComparisons+=b.length;sets++}
 // exact rank comparison includes large integers, dependent, zero and axis normals.
 for(let t=0;t<80;t++){let M=Array.from({length:1+rnd(d+5)},()=>Array.from({length:d+1},()=>BigInt(rnd(9)-4)*(t%7===0?1n<<90n:1n)));
  if(t%4===0)M.push(M[0].map(x=>x*3n));if(t%5===0){let q=Array(d+1).fill(0n);q[rnd(d)]=3n;M.push(q)}
  assert.equal(C.rankTest(M,d),S.rank(M.map(r=>r.slice(0,d))));rankTests++}
}
// Generator early close then next query validates finally release and no state leakage.
let H=S.box(8),V=K.boxVertices(8);process.env.D029_MODE='C';for(let _ of C.edges(V,H,8,{}))break;
assert.deepEqual(es(C.edges(V,H,8,{})),es(B.edges(V,H,8,{})));
let s=C.metrics();assert(s.buffer_reuses>0&&s.incremental_eliminations>0&&s.intersection_dot_reuses>0);
assert(s.idle_typed_bytes<=2359296);
assert(!C.supported(1000000,30,10));
let out={poly,sets,edgeComparisons,clips,rankTests,degenerate,stats:s};fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2));console.log(out)
