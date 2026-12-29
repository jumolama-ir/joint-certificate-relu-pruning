'use strict';
// D029 exact compact CSR incidence and reusable workspace. Coordinates remain arbitrary precision.
const S=require('./solver'),ER=require('./exactrank'),STREAM=require('./edge-stream'),assert=require('node:assert/strict');
const inc=(s,k,v=1)=>s[k]=(s[k]||0)+v,peak=(s,k,v)=>s[k]=Math.max(s[k]||0,v);
let fresh=0,stats={},idle=null,clipIdle=null;
const mode=()=>process.env.D029_MODE||'B',enabled=()=>!fresh&&['F','C'].includes(mode()),incremental=()=>enabled()&&mode()==='C';
function reset(){stats={};idle=null;clipIdle=null}
function metrics(){return {...stats,idle_typed_bytes:bytes(idle)+bytes(clipIdle)}}
function withFresh(fn){fresh++;try{return fn()}finally{fresh--}}
function bytes(f){return f?Object.values(f).reduce((n,a)=>n+(ArrayBuffer.isView(a)?a.byteLength:0),0):0}
function cap(n){let k=1;while(k<n)k*=2;return k}
function ensure(f,k,Type,n,copy=false){let a=f[k];if(a&&a.length>=n){inc(stats,'buffer_reuses');return a}
 const b=new Type(cap(Math.max(1,n)));if(a&&copy)b.set(a);f[k]=b;inc(stats,'typed_allocations');inc(stats,'typed_alloc_bytes',b.byteLength);peak(stats,'frame_typed_peak',bytes(f));return b}
function take(){let f=idle||{};if(idle)inc(stats,'frame_reuses');else inc(stats,'frame_allocations');idle=null;return f}
function release(f){if(f.basis)f.basis.fill(0n);if(f.tmp)f.tmp.fill(0n);if(bytes(f)<=2*1048576&&!idle)idle=f;else inc(stats,'frame_drops');peak(stats,'idle_typed_peak',bytes(idle)+bytes(clipIdle))}
function canonicalRows(H,d){let map=new Map();for(let r of H){let g=0n;for(let x of r){g=S.gcd(g,x);if(g===1n)break}
 if(!g)continue;let q=g===1n?r:r.map(x=>x/g);let has=false;for(let i=0;i<d;i++)if(q[i]){has=true;break}if(has)map.set(q.join(','),q)}
 return [...map.values()]}
function dot(r,v){let z=0n;for(let j=0;j<r.length;j++){let a=r[j];if(a===1n)z+=v[j];else if(a===-1n)z-=v[j];else if(a)z+=a*v[j]}return z}
function sparseDot(r,v,cols,l,h){let z=0n;for(let k=l;k<h;k++){let j=cols[k],a=r[j];if(a===1n)z+=v[j];else if(a===-1n)z-=v[j];else z+=a*v[j]}return z}
// In-place fraction-free elimination of common rows; all coordinates remain BigInt.
// Axis rows eliminate their dimension by quotient; non-axis rows restrict to free coords.
function rankIDs(N,ids,count,d,f,axes){let mask=ensure(f,'axisMask',Uint8Array,d);mask.fill(0,0,d);let na=0;
 for(let j=0;j<count;j++){let ax=axes[ids[j]];if(ax>=0&&!mask[ax]){mask[ax]=1;na++}}
 let free=ensure(f,'free',Uint32Array,d),k=0;for(let j=0;j<d;j++)if(!mask[j])free[k++]=j;
 if(k===0)return d;
 let used=ensure(f,'pivots',Uint8Array,k);used.fill(0,0,k);
 let b=f.basis||(f.basis=[]),a=f.tmp||(f.tmp=[]);if(b.length<k*k)b.length=k*k;if(a.length<k)a.length=k;
 let nr=0;
 for(let h=0;h<count;h++){let id=ids[h];if(axes[id]>=0)continue;let r=N[id];
  for(let j=0;j<k;j++)a[j]=r[free[j]];
  for(let j=0;j<k;j++)if(used[j]&&a[j]){let x=a[j],u=b[j*k+j],g=0n;
   // earlier columns remain zero or must also scale; transform the whole vector.
   for(let l=0;l<k;l++){a[l]=a[l]*u-x*b[j*k+l];g=S.gcd(g,a[l])}
   if(g>1n)for(let l=0;l<k;l++)a[l]/=g;
   inc(stats,'incremental_eliminations')
  }
  let j=0;while(j<k&&!a[j])j++;if(j===k)continue;let g=0n;for(let l=0;l<k;l++)g=S.gcd(g,a[l]);
  if(a[j]<0n)g=-g;for(let l=0;l<k;l++)b[j*k+l]=a[l]/g;
  used[j]=1;nr++;if(nr===k)break;
 }
 return na+nr
}
function axisIds(N,d,f){let a=ensure(f,'rowAxis',Int32Array,N.length);for(let j=0;j<N.length;j++){let x=-1;for(let k=0;k<d;k++)if(N[j][k]){if(x!==-1){x=-2;break}x=k}a[j]=x}return a}
function rankTest(M,d){let f=take();try{let ids=ensure(f,'commonIds',Uint32Array,M.length);for(let i=0;i<M.length;i++)ids[i]=i;return rankIDs(M,ids,M.length,d,f,axisIds(M,d,f))}finally{release(f)}}
function supported(n,m,d){return n*m<=5000000&&m*Math.ceil(n/32)<=1000000&&d<=128}
function* scan(verts,H,d,st,side,opposite,indexed=false,opt=incremental()){
 const n=verts.length,L=Math.ceil(n/32);if(n<2)return;
 const N=opt?canonicalRows(H,d):S.uniqueRows(H).filter(r=>r.slice(0,d).some(Boolean)),m=N.length;
 // Outside the compact workspace guard, reconstruct the exact Map and delegate.
 if(!supported(n,m,d)){inc(stats,'workspace_fallback');let V=new Map(verts.map(v=>[v.join(','),v])),s=side?new Map(verts.map((v,i)=>[v.join(','),side[i]])):null,map=indexed?new Map(verts.map((v,i)=>[v,i])):null;
  for(let [u,v] of STREAM.edges(V,H,d,st,s,opposite))yield indexed?[map.get(u),map.get(v)]:[u,v];return}
 const f=take();try{
 let post=ensure(f,'post',Uint32Array,m*L);post.fill(0,0,m*L);
 let off=ensure(f,'off',Uint32Array,n+1),ids=ensure(f,'ids',Uint32Array,Math.min(n*d,n*m));off[0]=0;
 let P=ensure(f,'P',Uint32Array,L),M=ensure(f,'M',Uint32Array,L);P.fill(0,0,L);M.fill(0,0,L);
 let ro=opt?ensure(f,'rowOff',Uint32Array,m+1):null,cols=opt?ensure(f,'rowCols',Uint32Array,m*(d+1)):null,nnz=0;if(opt)ro[0]=0;
 if(opt)for(let j=0;j<m;j++){for(let k=0;k<=d;k++)if(N[j][k])cols[nnz++]=k;ro[j+1]=nnz}
 let at=0;
 for(let i=0;i<n;i++){let v=verts[i],w=i>>>5,bit=1<<(i&31);
  for(let j=0;j<m;j++){let z=opt?sparseDot(N[j],v,cols,ro[j],ro[j+1]):S.dot(N[j],v);if(z!==0n)continue;
   if(at===ids.length)ids=ensure(f,'ids',Uint32Array,at+1,true);ids[at++]=j;post[j*L+w]|=bit}
  off[i+1]=at;assert(at-off[i]>=d,'bounded vertex requires D independent tight normals');
  let s=side?side[i]:0;if(s===1)P[w]|=bit;else if(s===-1)M[w]|=bit;
 }
 inc(stats,'edge_calls');inc(stats,'incidence_dot_calls',m*n);inc(stats,'incidence_terms',opt?nnz*n:m*n*(d+1));inc(stats,'incidence_full_terms',m*n*(d+1));
 peak(stats,'active_entries_peak',at);peak(stats,'posting_words_peak',m*L);
 peak(stats,'csr_logical_bytes_peak',4*(m*L+n+1+at+2*L));
 let dp=ensure(f,'dp',Uint32Array,d+1),common=ensure(f,'commonIds',Uint32Array,m),axes=opt?axisIds(N,d,f):null,last=(n%32)?(2**(n%32)-1)>>>0:0xffffffff;
 for(let i=0;i<n-1;i++){
  let lo=off[i],hi=off[i+1],alen=hi-lo,need=d-1,missing=alen-d+1,q=side?side[i]:0;
  if(opposite&&!q)continue;
  for(let w=i>>>5;w<L;w++){
   let e=w===(i>>>5)?((i&31)===31?0:0xffffffff<<((i&31)+1)):0xffffffff;
   if(w===L-1)e&=last;
   if(side){if(opposite)e&=q===1?M[w]:P[w];else if(q===1)e&=~P[w];else if(q===-1)e&=~M[w]}
   if(!e)continue;let z=0;
   if(alen===d){let all=e,almost=e;for(let k=lo;k<hi;k++){let v=post[ids[k]*L+w];almost=(almost&v)|all;all&=v;if(!almost)break}z=almost}
   else if(missing<need){dp.fill(e,0,missing+1);for(let k=lo;k<hi;k++){let v=post[ids[k]*L+w];for(let a=missing;a>0;a--)dp[a]=(dp[a]&v)|dp[a-1];dp[0]&=v;if(!dp[missing])break}z=dp[missing]}
   else{dp.fill(0,1,need+1);dp[0]=e;for(let k=lo;k<hi;k++){let v=post[ids[k]*L+w];for(let a=need;a>0;a--)dp[a]|=dp[a-1]&v}z=dp[need]}
   z=(z&e)>>>0;
   while(z){let b=(z&-z)>>>0,j=32*w+31-Math.clz32(b);z=(z^b)>>>0;inc(st,'compact_candidate_pairs');
    if(alen===d||off[j+1]-off[j]===d)inc(st,'compact_rank_elided');
    else{
     let a=lo,c=off[j],end=off[j+1],k=0;while(a<hi&&c<end){if(ids[a]===ids[c]){common[k++]=ids[a];a++;c++}else if(ids[a]<ids[c])a++;else c++}
     inc(stats,'degenerate_rank_calls');let rank=opt?rankIDs(N,common,k,d,f,axes):ER.normals(Array.from(common.subarray(0,k),x=>N[x]),d);if(rank!==need)continue
    }
    inc(st,'lift_edges');yield indexed?[i,j]:[verts[i],verts[j]]
   }
  }
 }
 }finally{release(f)}
}
function* edges(V,H,d,st,side=null,opp=false){let verts=[...V.values()],sign=null;if(side){sign=new Int8Array(V.size);let i=0;for(let k of V.keys())sign[i++]=side.get(k)||0}yield* scan(verts,H,d,st,sign,opp)}
// Exact clipping: one signed dot per original vertex; reuse across all intersections.
// Keep coordinates immutable; only the newly produced vector is reduced in-place.
function clip(V,H,r,d,st){
 let f=clipIdle||{zs:[],verts:[]};clipIdle=null;
 const n=V.size;if(n>250000)throw new RangeError('compact clip guard');let sig=ensure(f,'sign',Int8Array,n),a=f.zs,verts=f.verts;let p=0,q=0,i=0;
 try{
 for(let v of V.values()){let z=dot(r,v);verts[i]=v;a[i]=z;sig[i++]=z>0n?1:z<0n?-1:0;if(z>0n)p++;else if(z<0n)q++}
 verts.length=a.length=n;inc(stats,'compact_clip_calls');inc(stats,'clip_sign_dots',n);
 if(!q)return V;
 let out=new Map();i=0;for(let [k,v] of V)if(sig[i++]>=0)out.set(k,v);
 if(!p)return out;
 for(let [u,v] of scan(verts,H,d,st,sig,true,true,true)){
  let x=verts[u],y=verts[v],A=a[u],B=a[v],w=new Array(d+1),g=0n;
  for(let j=0;j<=d;j++){w[j]=A*y[j]-B*x[j];g=S.gcd(g,w[j])}
  if(w[d]<0n)g=-g;
  for(let j=0;j<=d;j++)w[j]/=g;
  if(dot(r,w)!==0n||w[d]<=0n)throw Error('invalid compact edge intersection');
  out.set(w.join(','),w);inc(stats,'intersection_dot_reuses',2);inc(st,'indexed_intersections')
 }
 inc(st,'stream_clip_calls');return out;
 }finally{a.length=verts.length=0;if(bytes(f)<=262144&&!clipIdle)clipIdle=f;peak(stats,'idle_typed_peak',bytes(idle)+bytes(clipIdle))}
}
function* indexedEdges(verts,H,d,st,sign){yield* scan(verts,H,d,st,sign,false,true,true)}
module.exports={reset,metrics,enabled,incremental,withFresh,edges,indexedEdges,clip,rankTest,supported};
