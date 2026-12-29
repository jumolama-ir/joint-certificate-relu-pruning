'use strict';
// D024 exact search primitives. No floating tolerances for geometry.
const S=require('./solver'),K=require('./kinetic'),assert=require('node:assert/strict');
const {Q,cmp,dot,gcd,interp,rank}=S,Z=Q(0n),ONE=Q(1n);
const inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
const abs=x=>x<0n?-x:x;
const eqr=(a,b)=>a.every((x,i)=>x===b[i]);
const norm=r=>{let g=r.reduce(gcd,0n);return g?r.map(x=>x/g):r};
const binom=(n,k)=>{if(k<0||n<k)return 0;let a=1;for(let i=1;i<=k;i++)a=a*(n-i+1)/i;return a};
// Bounded insertion-order cache (FIFO; hits do not reorder). Two limits; units are logical payload counts, NOT measured JS heap bytes.
// Eviction can only remove memoized results. Identity IDs are never recycled.
class BoundedCache{
 constructor(max,units,weight){this.m=new Map();this.max=max;this.units=units;this.weight=weight;this.used=0;this.peak=0;this.evictions=0}
 get size(){return this.m.size}
 has(k){return this.m.has(k)}
 get(k){if(!this.m.has(k))return undefined;return this.m.get(k).v}
 set(k,v){let w=this.weight(v);if(this.m.has(k)){this.used-=this.m.get(k).w;this.m.delete(k)}
  if(w>this.units)return this;
  while(this.m.size&&(this.m.size>=this.max||this.used+w>this.units)){let f=this.m.keys().next().value;this.used-=this.m.get(f).w;this.m.delete(f);this.evictions++}
  this.m.set(k,{v,w});this.used+=w;this.peak=Math.max(this.peak,this.used);return this
 }
 clear(){this.m.clear();this.used=0}
}
// Append one exact integer row to a persistent echelon basis. A null basis
// marks that this prefix is rank deficient at that endpoint permanently.
function append(E,r,k){
 if(E===null)return null;
 let a=r.slice(0,k);
 for(let [j,b] of E)if(a[j]){const v=a[j],u=b[j];a=a.map((x,i)=>x*u-v*b[i]);let g=a.reduce(gcd,0n);if(g>1n)a=a.map(x=>x/g)}
 let j=a.findIndex(Boolean);if(j<0)return null;
 let g=a.reduce(gcd,0n);if(g>1n)a=a.map(x=>x/g);if(a[j]<0n)a=a.map(x=>-x);
 // Previous echelon rows may have pivot indices greater than j; elimination
 // remains valid in ascending pivot order because each new row has zero at all old pivots.
 let out=E.slice();let ix=out.findIndex(([i])=>i>j);if(ix<0)out.push([j,a]);else out.splice(ix,0,[j,a]);return out
}
// Every k-minor of any rank-one pencil is affine. If a p-row prefix has
// row rank <p at both endpoints, no p-minor is nonzero anywhere on the ray.
// Track endpoint deficiency monotonically: a deficient prefix cannot be extended to full row rank.
function* independent(pairs,k,ncols,st,tag){
 let n=pairs.length;let pre=[];
 function* dfs(start,a,b){
  const need=k-pre.length;if(!need){inc(st,tag+'_leaves');yield pre.slice();return}
  for(let i=start;i<=n-need;i++){
   inc(st,tag+'_nodes');let p=pairs[i],A=append(a,p[0],ncols),B=(a===b&&eqr(p[0],p[1]))?A:append(b,p[1],ncols);
   if(A===null&&B===null){inc(st,tag+'_pruned_subtrees');inc(st,tag+'_skipped_leaves',binom(n-i-1,need-1));continue}
   pre.push(i);yield* dfs(i+1,A,B);pre.pop()
  }
 }
 const e=[];yield* dfs(0,e,e)
}
// Fast exact structural bound: rows supported on one identical column are dependent;
// for any prefix union of supports, rank cannot exceed the number of columns.
function* structural(pairs,k,ncols,st,tag,limit=null){
 const n=pairs.length,masks=pairs.map(p=>{let z=0;for(let j=0;j<ncols;j++)if(p[0][j]||p[1][j])z|=1<<j;return z});
 // A basis containing x_j=±1 cannot also contain a hyperplane whose
 // restriction to that face is strictly of one sign throughout the prefix.
 // Only apply to spatial vertex bases, never to conservative event minors.
 let incompatible=Array(n).fill(0);
 if(limit&&n<=30){
  let at=pairs.map(p=>[p[0],interp(p[0],p[1],limit)]);
  for(let i=0;i<n;i++){
   let p=pairs[i];
   if(!eqr(p[0],p[1]))continue;
   let idx=p[0].slice(0,ncols).map((z,j)=>z?j:-1).filter(j=>j>=0);
   if(idx.length!==1)continue;
   const j=idx[0],a=p[0][j],b=p[0][ncols];
   if(abs(a)!==abs(b))continue;
   let sign=-b/a;
   for(let k=0;k<n;k++)if(k!==i){
    let f=r=>{let q=r[ncols]+sign*r[j],rad=r.slice(0,ncols).reduce((s,z,l)=>s+(l===j?0n:abs(z)),0n);return [q-rad,q+rad]};
    let u=f(at[k][0]),v=f(at[k][1]);inc(st,'face_pair_tests');
    if(u[0]>0n&&v[0]>0n||u[1]<0n&&v[1]<0n){incompatible[i]|=1<<k;incompatible[k]|=1<<i;inc(st,'face_incompatible_pairs')}
   }
  }
 }
 let pre=[];const pop=x=>{let c=0;while(x){x&=x-1;c++}return c};
 function* dfs(start,used,single,blocked){
  let need=k-pre.length;if(!need){inc(st,tag+'_leaves');yield pre.slice();return}
  for(let i=start;i<=n-need;i++){
   inc(st,tag+'_nodes');let m=masks[i],u=used|m,one=m&&(m&(m-1))===0;
   if((blocked&(1<<i))&&n<=30){inc(st,tag+'_face_pruned_subtrees');inc(st,tag+'_face_skipped_leaves',binom(n-i-1,need-1));continue}
   if(!m||one&&(single&m)||pop(u)<pre.length+1){inc(st,tag+'_pruned_subtrees');inc(st,tag+'_skipped_leaves',binom(n-i-1,need-1));continue}
   pre.push(i);yield* dfs(i+1,u,single|(one?m:0),blocked|incompatible[i]);pre.pop()
  }
 }
 yield* dfs(0,0,0,0)
}
function* adaptive(pairs,k,ncols,st,tag,limit=null){
 // Full endpoint rank evaluation for modest search. For large query sets,
 // cheap support bounds avoid repeated BigInt elimination on cached leaves.
 let work=binom(pairs.length,k);
 if(ncols<=30&&work>120){inc(st,tag+'_structural_search');yield* structural(pairs,k,ncols,st,tag,limit)}
 else {inc(st,tag+'_rank_search');yield* independent(pairs,k,ncols,st,tag)}
}
function mayTight(p,limit,d,lo=Z){
 let b=interp(p[0],p[1],limit),mn=r=>r[d]-r.slice(0,d).reduce((s,x)=>s+abs(x),0n),mx=r=>r[d]+r.slice(0,d).reduce((s,x)=>s+abs(x),0n);
 let a=interp(p[0],p[1],lo);return !(mn(a)>0n&&mn(b)>0n||mx(a)<0n&&mx(b)<0n)
}
function extrema(V,r,d){let lo=null,hi=null;for(let v of V.values()){let a=dot(r,v),b=v[d];if(lo===null||a*lo[1]<lo[0]*b)lo=[a,b];if(hi===null||a*hi[1]>hi[0]*b)hi=[a,b]}return {lo,hi}}
const zero=()=>[];
function traverse(N,d,e,lo,hi,st,staticMode,clipper=K.clip){
 const H=N.slice(0,-1).reduce((n,m)=>n+m.b.length,0);assert(H<=50,'mask exact numbering cap 50');
 const B=S.box(d),verts=K.boxVertices(d),I=Array.from({length:d},(_,i)=>Array.from({length:d+1},(_,j)=>i===j?1n:0n)),zr=Array(d+1).fill(0n);
 const out=[];let A=B.slice(),C=B.slice(),bits=[],pa=I,pb=I;
 inc(st,staticMode?'static_template_calls':'moving_template_calls');inc(st,staticMode?'static_mask_upper':'moving_mask_upper',2**H);
 function linear(l,prev,end){return N[l].W.map((w,i)=>{
  let r=zr.slice();r[d]=N[l].b[i];
  if(e&&end&&l===e.l&&i===e.i&&e.j===-1)r[d]=e.delta===undefined?0n:r[d]+BigInt(e.delta);
  for(let j=0;j<w.length;j++){let u=w[j];if(e&&end&&l===e.l&&i===e.i&&j===e.j)u=e.delta===undefined?0n:u+BigInt(e.delta);if(u)for(let k=0;k<=d;k++)r[k]+=u*prev[j][k]}
  return r
 })}
 function cut(V,rows,r){
  let q=norm(r);if(!q.some(Boolean))return [V,rows];
  let W=clipper(V,rows,q,d,st);inc(st,staticMode?'static_incremental_cuts':'relaxation_cuts');
  return [W,rows.concat([q])]
 }
 function walk(l,pa,pb,V,rows,mask,k){
  const Ra=linear(l,pa,false),Rb=linear(l,pb,true);
  if(l===N.length-1){
   const m={mask,bits:bits.slice(),A:A.slice(),B:C.slice(),O:Ra,P:Rb};
   if(staticMode)out.push({m,rows:A.map((r,i)=>interp(r,C[i],lo)),vs:V});else out.push(m);
   inc(st,staticMode?'static_masks_retained':'moving_masks_retained');return
  }
  let nexta=[],nextb=[];
  function step(i,V,rows,mask,k){
   if(i===Ra.length){walk(l+1,nexta,nextb,V,rows,mask,k);return}
   let a=Ra[i],b=Rb[i],u=interp(a,b,lo),v=interp(a,b,hi);
   // For moving search lo=0, hi=limit; scale to common denominator.
   if(lo[1]!==hi[1]){u=u.map(x=>x*hi[1]);v=v.map(x=>x*lo[1])}
   let x=extrema(V,u,d),y=eqr(u,v)?x:extrema(V,v,d);
   for(let bit of [0,1]){
    inc(st,staticMode?'static_activation_nodes':'moving_activation_nodes');
    if(staticMode){
     // For static full-dim cells, only strict interior of each sign, except all-zero inactive.
     if(bit?x.hi[0]<=0n:x.lo[0]>=0n&&x.hi[0]>0n){inc(st,'static_activation_prunes');continue}
    }else{
     // Do not remove an isolated zero-sign contact; graph can depend on event points.
     if(bit?(x.hi[0]<0n&&y.hi[0]<0n||a.every(z=>!z)&&b.every(z=>!z)):(x.lo[0]>0n&&y.lo[0]>0n)){inc(st,'moving_activation_prunes');continue}
    }
    let s=bit?1n:-1n,aa=a.map(z=>s*z),bb=b.map(z=>s*z),uu=u.map(z=>s*z),vv=v.map(z=>s*z);
    let [W,rr]=[V,rows];
    let guaranteed=bit?x.lo[0]>=0n&&y.lo[0]>=0n:x.hi[0]<=0n&&y.hi[0]<=0n;
    if(!guaranteed){
     if(eqr(uu,vv)){[W,rr]=cut(V,rows,uu)}
     else{
      // If (1-lambda)u*x+lambda*v*x>=0 then both
      // u*x+max(0,max_P((v-u)*x)) >=0 and the reverse are necessary.
      for(let [r,o] of [[uu,vv],[vv,uu]]){
       let diff=o.map((z,j)=>z-r[j]),h=extrema(V,diff,d).hi,hp=h[0]>0n?h:ONE.map((z,j)=>j?1n:0n);
       let relaxed=r.map((z,j)=>z*hp[1]+(j===d?hp[0]:0n));[W,rr]=cut(W,rr,relaxed);if(!W.size)break
      }
     }
    }
    if(!W.size){inc(st,staticMode?'static_activation_prunes':'relaxation_empty_prunes');continue}
    // Static cuts chosen with strictly positive interior ensure full dimension.
    A.push(aa);C.push(bb);bits.push(bit);nexta.push(bit?a:zr);nextb.push(bit?b:zr);
    step(i+1,W,rr,mask+bit*2**k,k+1);
    A.pop();C.pop();bits.pop();nexta.pop();nextb.pop();
   }
  }
  step(0,V,rows,mask,k)
 }
 walk(0,pa,pb,verts,B,0,0);out.sort((a,b)=>(a.m??a).mask-(b.m??b).mask);return out
}
const staticCells=(N,d,e,t,st,clipper)=>traverse(N,d,e,t,t,st,true,clipper);
const movingTemplates=(N,d,e,limit,st,lo=Z,clipper)=>traverse(N,d,e,lo,limit,st,false,clipper);
module.exports={BoundedCache,independent,structural,adaptive,mayTight,staticCells,movingTemplates,append,binom};
