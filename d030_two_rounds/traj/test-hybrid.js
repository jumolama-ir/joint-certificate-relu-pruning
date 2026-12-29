'use strict';
const S=require('./solver'),K=require('./kinetic'),E=require('./edge-stream'),HY=require('./hybrid'),C=require('./fastclip'),R=require('./reuse'),fs=require('fs'),assert=require('node:assert/strict');
const key=(a,b)=>[a.join(','),b.join(',')].sort().join('|'),es=it=>[...it].map(([a,b])=>key(a,b)).sort();
const vs=V=>[...V.keys()].sort();let st={},cases=0,comparisons=0,filtered=0,clips=0,degenerate=0,t=0,seed=8791;
const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>13)%n};
function check(V,H,d){
 if(!V.size)return;cases++;if(S.rank([...V.values()])<d+1)degenerate++;
 const base=es(E.edges(V,H,d,{})),sign=new Map([...V].map(([k,v])=>{let z=v[0]+2n*v[1]-v[d];return [k,z>0n?1:z<0n?-1:0]}));
 for(let mode of ['sparse','dense','auto']){
  assert.deepEqual(es(HY.edges(V,H,d,st,null,false,mode)),base);
  for(let opp of [false,true]){
   const want=base.filter(k=>{let [a,b]=k.split('|'),x=sign.get(a),y=sign.get(b);return opp?x*y===-1:!x||!y||x!==y});
   assert.deepEqual(es(HY.edges(V,H,d,st,sign,opp,mode)),want);filtered++;
   if(opp&&mode==='auto'){assert.deepEqual(es(HY.edges(V,H,d,st,sign,true,'pair')),want);filtered++}
  }
 }
 comparisons+=base.length*3;
}
for(let d=2;d<=10;d++){
 let H=S.box(d),V=K.boxVertices(d);process.env.D027_MODE='HCR';R.clear();R.setEpoch('test-'+t++);check(V,H,d);
 // Exact deterministic box and varied cuts, include affine degeneracy and redundant rows.
 for(let trial=0;trial<3;trial++){
  H=S.box(d);V=K.boxVertices(d);let z=Array.from({length:d+1},()=>BigInt(rnd(7)-3));if(!z.slice(0,d).some(Boolean))z[0]=1n;
  let rows=[z,Array.from({length:d+1},()=>BigInt(rnd(5)-2)),trial===0?z.map(x=>-x):z.map(x=>2n*x)];
  for(let r of rows){process.env.D027_MODE='B';let a=C.clip(V,H,r,d,{});process.env.D027_MODE='HCR';R.setEpoch('test-'+t++);let b=C.clip(V,H,r,d,st);
   R.setEpoch('test-'+t++);let c=C.clip(V,H.slice().reverse().map(r=>r.map(x=>3n*x)),r.map(x=>5n*x),d,st);
   assert.deepEqual(vs(a),vs(b));assert.deepEqual(vs(a),vs(c));clips++;
   V=b;H.push(r);if(!V.size)break
  }check(V,H,d)
 }
}
// Same final oriented row set, different clipping path, different row order; cache cannot mix opposing halfspaces.
for(let d of [5,7,9]){
 R.clear();let H=S.box(d),V=K.boxVertices(d);let a=Array(d+1).fill(0n),b=a.slice();a[0]=1n;b[1]=1n;
 let V1=C.clip(V,H,a,d,st),V2=C.clip(V1,H.concat([a]),b,d,st);
 R.setEpoch('cross-'+d);let U1=C.clip(V,H,b,d,st),U2=C.clip(U1,H.concat([b]),a,d,st);assert.deepEqual(vs(V2),vs(U2));
 let opposite=C.clip(V,H,a.map(x=>-x),d,st);assert.notDeepEqual(vs(V1),vs(opposite));clips+=5
}
assert(st.hybrid_sparse_vertices>0&&st.hybrid_dense_vertices>0&&st.hybrid_clip_pair_calls>0&&st.reuse_cut_cross_round_hits>0);
let out={cases,comparisons,filtered,clips,degenerate,stats:st};fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2));console.log(out)
