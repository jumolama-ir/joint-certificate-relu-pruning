'use strict';
const S=require('./solver'),ER=require('./exactrank'),R=require('./reuse'),assert=require('node:assert/strict');
const inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
const peak=(s,k,n)=>s[k]=Math.max(s[k]||0,n);
function common(a,b){let x=0,y=0,out=[];while(x<a.length&&y<b.length){if(a[x]===b[y]){out.push(a[x]);x++;y++}else if(a[x]<b[y])x++;else y++}return out}
function prepare(V,H,d,st){
 let N=S.uniqueRows(H).filter(r=>r.slice(0,d).some(Boolean)).map(r=>[r.join(','),r]).sort((a,b)=>a[0].localeCompare(b[0])).map(x=>x[1]),k,p;
 if(R.enabled()){k=R.prepareKey(V,N,d);p=R.getInc(k,st);if(p)return p}
 let arr=[...V],active=[],lists=N.map(()=>[]),n=arr.length,L=Math.ceil(n/32),post=N.map(()=>new Uint32Array(L));
 for(let i=0;i<n;i++){let a=[],v=arr[i][1];for(let j=0;j<N.length;j++)if(S.dot(N[j],v)===0n){a.push(j);lists[j].push(i);post[j][i>>>5]|=1<<(i&31)}
  assert(a.length>=d);active.push(a)}
 p={N,arr,active,lists,post,n,L};inc(st,'hybrid_incidence_builds');peak(st,'hybrid_posting_words_peak',N.length*L);peak(st,'hybrid_active_entries_peak',active.reduce((z,a)=>z+a.length,0));
 if(R.enabled())R.setInc(k,p,st);return p
}
function lower(a,x){let l=0,r=a.length;while(l<r){let m=(l+r)>>>1;if(a[m]<x)l=m+1;else r=m}return l}
function* edges(V,H,d,st,side=null,opposite=false,force='auto'){
 if(V.size<2)return;
 const p=prepare(V,H,d,st),{N,arr,active,lists,post,n,L}=p;
 const sign=arr.map(([k])=>side?.get(k)||0),P=new Uint32Array(L),M=new Uint32Array(L);
 for(let i=0;i<n;i++){if(sign[i]===1)P[i>>>5]|=1<<(i&31);if(sign[i]===-1)M[i>>>5]|=1<<(i&31)}
 const allowed=(i,j)=>opposite?sign[i]*sign[j]===-1:!sign[i]||!sign[j]||sign[i]!==sign[j];
 const paired=(i,j)=>{
  const a=active[i],b=active[j],J=common(a,b);
  if(J.length<d-1)return false;
  if(a.length===d||b.length===d){inc(st,'hybrid_rank_elided');return true}
  return rankCheck(J)
 };
 const rankCheck=J=>{inc(st,'hybrid_rank_queries');return R.rank(N,J,d,st,(N,J,d)=>{inc(st,'hybrid_rank_evals');return ER.normals(J.map(k=>N[k]),d)})===d-1};
 const pids=[],mids=[];for(let i=0;i<n;i++)if(sign[i]===1)pids.push(i);else if(sign[i]===-1)mids.push(i);
 // Opposite-side pair scan is useful when a clipping plane isolates only a handful of vertices.
 // Conservative proxy: n+ product*mean active length vs dense scan n*L*mean active length*min DP.
 let aMean=active.reduce((z,a)=>z+a.length,0)/n, prod=pids.length*mids.length;
 let pairCost=prod*(aMean+2),denseCost=n*L*(aMean+2)*Math.min(2,Math.max(1,aMean-d+2))/2;
 if(opposite&&(force==='pair'||force==='auto'&&pairCost<.7*denseCost)){
  inc(st,'hybrid_clip_pair_calls');inc(st,'hybrid_clip_pair_proxy',pairCost);
  for(let i of pids)for(let j of mids){inc(st,'hybrid_pair_candidates');if(paired(i,j)){inc(st,'lift_edges');yield [arr[Math.min(i,j)][1],arr[Math.max(i,j)][1]]}}return
 }
 const seen=new Int32Array(n),dp=new Uint32Array(d+1),last=(n%32)?(2**(n%32)-1)>>>0:0xffffffff;
 for(let i=0;i<n-1;i++){
  let a=active[i],k=a.length-d+1,q=d-1;if(opposite&&!sign[i])continue;
  // A candidate missing at most k of a's rows must occur in at least one of ANY k+1 rows.
  // Choose rarest suffix posting lists (after i), then validate the entire common set.
  let words=L-(i>>>5),dCost=words*(a.length*(a.length===d?2:Math.min(k+1,q+1))+2),piv=[],sCost=Infinity;
  // Cheap lower bound on each suffix: at most i+1 IDs can be removed.
  // If even the lower bound exceeds dense proxy, exact sparse estimate cannot win.
  let minLB=Infinity;for(let j of a)minLB=Math.min(minLB,Math.max(0,lists[j].length-i-1));
  if(force==='sparse'||force==='auto'&&minLB*(k+1)*(a.length+2)<=dCost){
   let suffix=[],min=Infinity;for(let j of a){let b=lower(lists[j],i+1),c=lists[j].length-b;suffix.push([j,b,c]);if(c<min)min=c}
   if(force==='sparse'||min*(k+1)*(a.length+2)<=dCost){
    piv=suffix.sort((x,y)=>x[2]-y[2]||x[0]-y[0]).slice(0,k+1);
    sCost=piv.reduce((z,x)=>z+x[2],0)*(a.length+2);
   }
  }
  let sparse=force==='sparse'||force==='auto'&&sCost<=dCost;
  if(sparse){
   inc(st,'hybrid_sparse_vertices');inc(st,'hybrid_sparse_proxy',sCost);let js=[];
   for(let [j,b] of piv)for(let l=b;l<lists[j].length;l++){let v=lists[j][l];inc(st,'hybrid_sparse_visits');if(seen[v]===i+1||!allowed(i,v))continue;seen[v]=i+1;js.push(v)}
   js.sort((x,y)=>x-y);
   for(let j of js){inc(st,'hybrid_sparse_candidates');if(paired(i,j)){inc(st,'lift_edges');yield [arr[i][1],arr[j][1]]}}
   continue
  }
  inc(st,'hybrid_dense_vertices');inc(st,'hybrid_dense_proxy',dCost);
  for(let w=i>>>5;w<L;w++){
   let e=w===(i>>>5)?((i&31)===31?0:0xffffffff<<((i&31)+1)):0xffffffff;
   if(w===L-1)e&=last;
   if(side){if(opposite)e&=sign[i]===1?M[w]:P[w];else if(sign[i]===1)e&=~P[w];else if(sign[i]===-1)e&=~M[w]}
   if(!e)continue;
   let z=0;inc(st,'hybrid_dense_words');
   if(a.length===d){let all=e,almost=e;for(let j of a){let v=post[j][w];almost=(almost&v)|all;all&=v;if(!almost)break}z=almost}
   else if(k<q){dp.fill(e,0,k+1);for(let j of a){let v=post[j][w];for(let r=k;r>0;r--)dp[r]=(dp[r]&v)|dp[r-1];dp[0]&=v;if(!dp[k])break}z=dp[k]}
   else{dp.fill(0,1,q+1);dp[0]=e;for(let j of a){let v=post[j][w];for(let r=q;r>0;r--)dp[r]|=dp[r-1]&v}z=dp[q]}
   z=(z&e)>>>0;
   while(z){let b=(z&-z)>>>0,j=32*w+(31-Math.clz32(b));z=(z^b)>>>0;inc(st,'hybrid_dense_candidates');
    if(a.length===d||active[j].length===d)inc(st,'hybrid_rank_elided');else if(!rankCheck(common(a,active[j])))continue;
    inc(st,'lift_edges');yield [arr[i][1],arr[j][1]]}
  }
 }
}
module.exports={edges,prepare,common};
