'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),S=require('./solver'),K=require('./kinetic'),E=require('./edge-stream'),A=require('./adaptive'),C=require('./fastclip');
const ek=(a,b)=>[a.join(','),b.join(',')].sort().join('|'),es=x=>[...x].map(([a,b])=>ek(a,b)).sort(),vs=x=>[...x.keys()].sort();
process.env.D027_MODE='B';process.env.D028_MODE='A';process.env.D028_SOFT_RSS_MIB='2048';
process.env.D028_CAP_MIB='0.5';process.env.D028_INITIAL_MIB='0.25';process.env.D028_MIN_MIB='0.125';process.env.D028_WINDOW='16';process.env.D028_SAMPLE_PERIOD='16';
A.reset();let poly=0,edgeComparisons=0,clips=0,seed=20261222,filtered=0;
const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>12)%n};
for(let d=3;d<=9;d++){
 let V=K.boxVertices(d),H=S.box(d);
 for(let t=0;t<4;t++){
  if(!V.size)break;poly++;
  let side=new Map([...V].map(([k,v])=>{let z=v[0]+v[1]-v[d];return [k,z>0n?1:z<0n?-1:0]}));
  for(let opp of [false,true]){
   let baseline=es(E.edges(V,H,d,{},side,opp));
   for(let m of ['pair','stream','auto']){assert.deepEqual(es(A.edges(V,H,d,{},side,opp,m)),baseline);edgeComparisons+=baseline.length;filtered++}
  }
  let r=Array.from({length:d+1},()=>BigInt(rnd(5)-2));if(!r.slice(0,d).some(Boolean))r[0]=1n;
  let base=A.withFresh(()=>C.clip(V,H,r,d,{})),a=C.clip(V,H,r,d,{});
  assert.deepEqual(vs(base),vs(a));A.setEpoch(d+':'+t);
  let b=C.clip(V,H.slice().reverse().map(h=>h.map(x=>3n*x)),r.map(x=>5n*x),d,{});
  assert.deepEqual(vs(a),vs(b));clips+=2;
  V=a;H.push(r);
 }
}
// deliberate cache hit, capacity/epoch check, orientation isolation and fresh bypass
let d=6,V=K.boxVertices(d),H=S.box(d),r=Array(d+1).fill(0n);r[0]=1n;
for(let i=0;i<120;i++){A.setEpoch('stress'+i);let expected=A.withFresh(()=>C.clip(V,H,r,d,{})),x=C.clip(V,H,r,d,{});assert.deepEqual(vs(x),vs(expected));clips++}
let neg=r.map(x=>-x);assert.notDeepEqual(vs(C.clip(V,H,r,d,{})),vs(C.clip(V,H,neg,d,{})));
let s=A.metrics();assert(s.cut_hits>0&&s.cross_epoch_hits>0);assert(s.cache_peak_units<=.5*1048576&&s.row_peak_units<=256*1024);
let before=JSON.stringify(A.metrics());A.withFresh(()=>C.clip(V,H,r,d,{}));assert.equal(JSON.stringify(A.metrics()),before);
// Force RSS pressure: must bypass and remain exact.
process.env.D028_SOFT_RSS_MIB='1';A.reset();let expected=A.withFresh(()=>C.clip(V,H,r,d,{}));assert.deepEqual(vs(expected),vs(C.clip(V,H,r,d,{})));let p=A.metrics();assert(p.pressure_enter===1&&p.pressure_bypass===1&&p.cache_live_units===0);
// Verify proxy actually selects thin pair and ordinary stream.
assert.equal(A.choice(1024,22,10,1,1023,0,true),'pair');
assert.equal(A.choice(1024,22,10,512,512,0,true),'stream');
// Explicitly exercise cache shrink and cooldown with deterministic fake fast raw calls.
// Return same immutable geometry under each constraint set using actual exact clip, but make lookup cost dominate via new distinct positive scaling-free rows.
process.env.D028_SOFT_RSS_MIB='2048';A.reset();
for(let i=0;i<40;i++){let rr=r.slice();rr[d]=BigInt(2+i);let b=A.withFresh(()=>C.clip(V,H,rr,d,{}));let c=C.clip(V,H,rr,d,{});assert.deepEqual(vs(b),vs(c));clips++}
let negative=A.metrics();assert(negative.policy_cooldowns>=1&&negative.cap_shrink>=1);assert(negative.policy_bypass>0);
let out={poly,edgeComparisons,filtered,clips,cacheStress:s,forcedPressure:p,negativeWindow:negative};fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2));console.log(JSON.stringify(out))
