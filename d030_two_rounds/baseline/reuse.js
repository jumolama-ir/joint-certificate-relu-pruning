'use strict';
// Bounded process-local geometry cache. Keys contain exact oriented constraints;
// same H implies the same convex hull under the clipper's exact vertex-set contract.
const S=require('./solver');
const inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
let epoch='init',suspended=0;
let rowsMemo=new WeakMap(),normMemo=new WeakMap(),verticesMemo=new WeakMap();
const enabled=()=>!suspended&&(process.env.D027_MODE||'HCR').includes('R');
class LRU{
 constructor(limit,units){this.limit=limit;this.units=units;this.used=0;this.m=new Map()}
 get(k,st,tag){let e=this.m.get(k);if(!e){inc(st,tag+'_misses');return undefined}
  this.m.delete(k);this.m.set(k,e);inc(st,tag+'_hits');if(e.epoch!==epoch)inc(st,tag+'_cross_round_hits');return e.v}
 set(k,v,w,st,tag){w+=2*k.length+128;if(w>this.units)return;
  if(this.m.has(k)){this.used-=this.m.get(k).w;this.m.delete(k)}
  while(this.m.size&&(this.m.size>=this.limit||this.used+w>this.units)){let key=this.m.keys().next().value;this.used-=this.m.get(key).w;this.m.delete(key);inc(st,tag+'_evictions')}
  this.m.set(k,{v,w,epoch});this.used+=w;st[tag+'_peak_units']=Math.max(st[tag+'_peak_units']||0,this.used);
 }
 clear(){this.m.clear();this.used=0}
}
const geom=new LRU(4096,12000000),incidence=new LRU(1024,4000000),ranks=new LRU(16384,2000000);
function canonRow(r){let q=rowsMemo.get(r);if(q!==undefined)return q;let g=r.reduce(S.gcd,0n);q=g?r.map(x=>x/g).join(','):'';rowsMemo.set(r,q);return q}
function hkey(H,d){return d+':'+[...new Set(H.map(canonRow).filter(Boolean))].sort().join('|')}
function cutKey(H,r,d){return hkey(H.concat([r]),d)}
function cutGet(H,r,d,st){let k=cutKey(H,r,d);return [k,geom.get(k,st,'reuse_cut')]}
function cutSet(k,V,st){let w=128;for(let [s,v] of V)w+=128+4*s.length+32*v.length;geom.set(k,V,w,st,'reuse_cut')}
function normKey(r,d){let a=r.slice(0,d),g=a.reduce(S.gcd,0n);if(!g)return '';if(a.find(Boolean)<0n)g=-g;return a.map(x=>x/g).join(',')}
function norms(N,d){let a=normMemo.get(N);if(!a){a=N.map(r=>normKey(r,d));normMemo.set(N,a)}return a}
function rank(N,ids,d,st,fn){
 if(!enabled())return fn(N,ids,d);
 let akeys=norms(N,d),k=d+':'+[...new Set(ids.map(i=>akeys[i]).filter(Boolean))].sort().join('|');
 let a=ranks.get(k,st,'reuse_rank');if(a!==undefined)return a;
 a=fn(N,ids,d);ranks.set(k,a,32,st,'reuse_rank');return a
}
// Cache incidence on the exact ordered vertex and exact normalized row set.
// Key uses full vertex keys, not a hash or a floating point approximation.
// Rows are sorted by canonical orientation, so reused IDs are valid.
function vertexKey(V){let k=verticesMemo.get(V);if(k===undefined){k=[...V.keys()].join('|');verticesMemo.set(V,k)}return k}
function prepareKey(V,N,d){return d+':'+N.map(r=>r.join(',')).join('|')+';'+vertexKey(V)}
function getInc(k,st){return incidence.get(k,st,'reuse_incidence')}
function setInc(k,p,st){
 let w=128+p.arr.length*48+p.N.length*64;
 for(let a of p.active)w+=32+8*a.length;
 for(let a of p.lists)w+=32+8*a.length;
 if(p.post)for(let a of p.post)w+=32+a.byteLength;
 incidence.set(k,p,w,st,'reuse_incidence')
}
function clear(){geom.clear();incidence.clear();ranks.clear();rowsMemo=new WeakMap();normMemo=new WeakMap();verticesMemo=new WeakMap()}
function withFresh(fn){suspended++;try{return fn()}finally{suspended--}}
function setEpoch(x){epoch=String(x)}
module.exports={enabled,cutGet,cutSet,rank,prepareKey,getInc,setInc,setEpoch,clear,withFresh,hkey};
