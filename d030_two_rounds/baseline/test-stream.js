'use strict';
const S=require('./solver'),B=require('./branch'),G=require('./geometry'),C=require('./fastclip'),K=require('./kinetic'),L=require('./lift'),E=require('./edge-stream'),fs=require('fs'),assert=require('node:assert/strict');
const Q=S.Q,Z=Q(0n),ONE=Q(1n);let seed=87349;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>13)%n};
const key=(a,b)=>[a.join(','),b.join(',')].sort().join('|');
const es=(it)=>[...it].map(([a,b])=>key(a,b)).sort();
let boxes=0,polytopes=0,clips=0,degenerate=0,filtered=0,edgeComparisons=0,rankElided=0,st={};
for(let d=2;d<=11;d++){
 let H=S.box(d),V=K.boxVertices(d),ref=es(L.edges(V,H,d,{},null,'B')),stream=es(E.edges(V,H,d,st));
 assert.equal(ref.length,d*2**(d-1));assert.deepEqual(stream,ref);boxes++;edgeComparisons+=ref.length;
 let side=new Map([...V].map(([k,v])=>[k,v[0]>0n?1:v[1]>0n?-1:0]));
 let expected=ref.filter(k=>{let [a,b]=k.split('|'),x=side.get(a),y=side.get(b);return !x||!y||x!==y});
 assert.deepEqual(es(E.edges(V,H,d,st,side)),expected);filtered++;
 let opp=ref.filter(k=>{let [a,b]=k.split('|'),x=side.get(a),y=side.get(b);return x*y===-1});
 assert.deepEqual(es(E.edges(V,H,d,st,side,true)),opp);filtered++;
}
for(let d=3;d<=8;d++)for(let trial=0;trial<5;trial++){
 let H=S.box(d),V=K.boxVertices(d),W=V;
 // Nontrivial convex clips, including two opposing inequalities (lower-dimensional contact).
 let z=Array.from({length:d+1},()=>BigInt(rnd(7)-3));if(!z.slice(0,d).some(Boolean))z[0]=1n;
 let rows=[z,Array.from({length:d+1},()=>BigInt(rnd(7)-3)),trial%2===0?z.map(x=>-x):Array.from({length:d+1},()=>BigInt(rnd(7)-3))];
 for(let r of rows){process.env.D026_MODE='B';V=C.clip(V,H,r,d,{});process.env.D026_MODE='TSC';W=C.clip(W,H,r,d,st);assert.deepEqual([...V.keys()].sort(),[...W.keys()].sort());H.push(r);clips++;if(!V.size)break}
 if(!V.size)continue;let base=es(L.edges(V,H,d,{},null,'B')),fresh=es(E.edges(V,H,d,st));
 assert.deepEqual(fresh,base);polytopes++;edgeComparisons+=base.length;
 if(S.rank([...V.values()])<d+1)degenerate++;
 let side=new Map([...V].map(([k,v])=>[k,S.dot(z,v)>0n?1:S.dot(z,v)<0n?-1:0]));
 let expected=base.filter(k=>{let [a,b]=k.split('|');return !side.get(a)||side.get(a)!==side.get(b)});
 for(let mode of ['S','PS','TS','TSC'])assert.deepEqual(es(L.edges(V,H,d,{},side,mode)),expected);
 filtered+=4;
}
// Add explicit zero-dimensional singleton, exact lower-dimensional segment, redundant constraints,
// and more active rows than ambient dimension; no full-dimensionality assumption.
for(let d=3;d<=6;d++){
 let H=S.box(d),V=K.boxVertices(d);
 for(let j=0;j<d-1;j++){let r=Array(d+1).fill(0n);r[j]=1n;for(let z of [r,r.map(x=>-x)]){V=C.clip(V,H,z,d,st);H.push(z)}}
 assert.equal(V.size,2);assert.equal(es(E.edges(V,H,d,st)).length,1);degenerate++;
 let r=Array(d+1).fill(0n);r[d-1]=1n;for(let z of [r,r.map(x=>-x)]){V=C.clip(V,H,z,d,st);H.push(z)}
 assert.equal(V.size,1);assert.equal(es(E.edges(V,H,d,st)).length,0);degenerate++;
}
fs.writeFileSync(process.argv[2],JSON.stringify({boxes,polytopes,clips,degenerate,filtered,edgeComparisons,stats:st},null,2));console.log({boxes,polytopes,clips,degenerate,filtered,edgeComparisons,rankElided:st.stream_simple_rank_elided});
