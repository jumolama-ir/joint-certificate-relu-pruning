'use strict';
// Exact edge incidence indexed clipping: each crossing edge lies on d-1 independent tight rows.
const S=require('./solver'),K=require('./kinetic'),{rank,dot,choose,gcd}=S;
const ER=require('./exactrank'),STREAM=require('./edge-stream'),HY=require('./hybrid'),R=require('./reuse');
const A=require('./adaptive'),C29=require('./compact');
const inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
function rawClip(V,H,r,d,st){
 if(d<5)return K.clip(V,H,r,d,st);
 if(C29.incremental()&&V.size<=250000&&(process.env.D026_MODE||'TSC').includes('C'))return C29.clip(V,H,r,d,st);
 let pos=[],neg=[],out=new Map(),zs=new Map();
 for(let [k,v] of V){let z=dot(r,v);zs.set(k,z);if(z>0n){pos.push([k,v]);out.set(k,v)}else if(z<0n)neg.push([k,v]);else out.set(k,v)}
 if(!neg.length)return V;if(!pos.length)return out;
 if((process.env.D026_MODE||'TSC').includes('C')){
  let side=new Map([...zs].map(([k,z])=>[k,z>0n?1:z<0n?-1:0])),ss={},ix=0;
  const hybrid=(process.env.D027_MODE||'HCR').includes('C');
  for(let [u,v] of (C29.enabled()?C29:A.edgeEnabled()?A:hybrid?HY:STREAM).edges(V,H,d,ss,side,true)){
   let a=dot(r,u),b=dot(r,v),p=u.map((x,i)=>a*v[i]-b*x),g=p.reduce(gcd,0n);if(p[d]<0n)g=-g;p=p.map(x=>x/g);
   if(dot(r,p)!==0n||p[d]<=0n)throw Error('invalid streamed edge intersection');out.set(p.join(','),p);ix++;
  }
  for(let [k,v] of Object.entries(ss)){let name='clip_'+k;if(k.endsWith('_peak')||k.endsWith('_peak_units'))st[name]=Math.max(st[name]||0,v);else inc(st,name,v)}
  inc(st,'stream_clip_calls');inc(st,'indexed_intersections',ix);return out
 }
 // Prefer smaller side as index. For each tight (d-1)-subset, true rank d-1 proves a one-dimensional face.
 if(pos.length>neg.length)[pos,neg]=[neg,pos];
 let N=S.uniqueRows(H).filter(h=>h.slice(0,d).some(Boolean)),index=new Map(),memo=new Map(),seen=new Set();
 function* keys(v){let ids=[];for(let i=0;i<N.length;i++)if(dot(N[i],v)===0n)ids.push(i);
  for(let I of choose(ids.length,d-1)){let J=I.map(i=>ids[i]),k=J.join(',');yield [k,J]}
 }
 for(let [k,v] of pos)for(let [z,J] of keys(v)){if(!index.has(z))index.set(z,[]);index.get(z).push([k,v]);inc(st,'indexed_face_keys')}
 for(let [k,v] of neg)for(let [z,J] of keys(v)){
  let us=index.get(z);if(!us)continue;
  if(!memo.has(z)){memo.set(z,ER.normals(J.map(i=>N[i]),d)===d-1);inc(st,'indexed_face_ranks')}
  if(!memo.get(z))continue;
  for(let [u,w] of us){let key=u+'|'+k;if(seen.has(key))continue;seen.add(key);
   let a=zs.get(u),b=zs.get(k),p=w.map((x,i)=>a*v[i]-b*x),g=p.reduce(gcd,0n);if(p[d]<0n)g=-g;p=p.map(x=>x/g);
   if(dot(r,p)!==0n||p[d]<=0n)throw Error('invalid edge intersection');out.set(p.join(','),p);inc(st,'indexed_intersections')
  }
 }
 return out
}
function clip(V,H,r,d,st){
 if(A.enabled())return A.clip(V,H,r,d,st,()=>rawClip(V,H,r,d,st));
 if(d<5||!R.enabled())return rawClip(V,H,r,d,st);
 let [key,hit]=R.cutGet(H,r,d,st);if(hit!==undefined)return hit;
 let out=rawClip(V,H,r,d,st);R.cutSet(key,out,st);return out
}
module.exports={clip,rawClip};
