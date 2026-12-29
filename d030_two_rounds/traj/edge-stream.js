'use strict';
// D026 exact streaming adjacency search using per-row bitset incidence.
// Vertices must be exactly the vertices of a bounded H-polytope (possibly lower dimensional).
const S=require('./solver'),ER=require('./exactrank'),assert=require('node:assert/strict');
const inc=(s,k,n=1)=>s[k]=(s[k]||0)+n;
const peak=(s,k,n)=>s[k]=Math.max(s[k]||0,n);
// compare common rows of two sorted lists
function common(a,b){let x=0,y=0,out=[];while(x<a.length&&y<b.length){if(a[x]===b[y]){out.push(a[x]);x++;y++}else if(a[x]<b[y])x++;else y++}return out}
function* edges(V,H,D,st,side=null,opposite=false){
 const N=S.uniqueRows(H).filter(r=>r.slice(0,D).some(Boolean)),arr=[...V],n=arr.length,L=Math.ceil(n/32);
 if(n<2)return;
 const post=N.map(()=>new Uint32Array(L)),active=[],P=new Uint32Array(L),M=new Uint32Array(L),C=new Uint32Array(L),last=(n%32)?(2**(n%32)-1)>>>0:0xffffffff;
 let nActive=0;
 for(let i=0;i<n;i++){
  const [key,v]=arr[i],a=[],w=i>>>5,bit=1<<(i&31);
  for(let j=0;j<N.length;j++)if(S.dot(N[j],v)===0n){a.push(j);post[j][w]|=bit}
  assert(a.length>=D,'bounded vertex requires D independent active normals');active.push(a);nActive+=a.length;
  const q=side?.get(key)||0;if(q===1)P[w]|=bit;else if(q===-1)M[w]|=bit;else C[w]|=bit;
 }
 peak(st,'stream_posting_words_peak',N.length*L+3*L);peak(st,'stream_active_entries_peak',nActive);peak(st,'stream_vertex_count_peak',n);
 // The first vertex of each pair owns it. No global edge list, face-key table or pair-dedup set.
 const dp=new Uint32Array(D+1);
 peak(st,'stream_dp_words_peak',dp.length);
 for(let i=0;i<n-1;i++){
  const [key,u]=arr[i],a=active[i],q=side?.get(key)||0,missing=a.length-D+1,need=D-1;
  if(opposite&&q===0)continue;
  for(let w=i>>>5;w<L;w++){
   let eligible=(w===i>>>5)?((i&31)===31?0:(0xffffffff<<((i&31)+1))):0xffffffff;
   if(w===L-1)eligible&=last;
   if(side){if(opposite)eligible&=q===1?M[w]:P[w];else if(q===1)eligible&=~P[w];else if(q===-1)eligible&=~M[w]}
   if(!eligible)continue;
   let z=0;
   if(a.length===D){ // D tight rows imply their normals are independent at a true vertex
    let all=eligible,almost=eligible;
    for(let j of a){let v=post[j][w];almost=(almost&v)|all;all&=v;if(!almost)break}
    z=almost;inc(st,'stream_simple_words');
   }else if(missing<need){
    // dp[k]: candidates with at most k missing rows among the rows processed so far
    dp.fill(eligible,0,missing+1);
    for(let j of a){let v=post[j][w];for(let k=missing;k>0;k--)dp[k]=(dp[k]&v)|dp[k-1];dp[0]&=v;if(!dp[missing])break}
    z=dp[missing];inc(st,'stream_degenerate_words');
   }else{
    // dp[k]: at least k common rows so far (alternate small-space recurrence)
    dp.fill(0,1,need+1);dp[0]=eligible;
    for(let j of a){let v=post[j][w];for(let k=need;k>0;k--)dp[k]|=dp[k-1]&v}
    z=dp[need];inc(st,'stream_degenerate_words');
   }
   z=(z&eligible)>>>0;
   while(z){let b=(z&-z)>>>0,j=32*w+(31-Math.clz32(b));z=(z^b)>>>0;inc(st,'stream_candidate_pairs');
    // Count threshold is necessary. When either vertex has exactly D active rows it is sufficient:
    // all D are independent, and distinct vertices cannot share D independent equalities.
    if(a.length===D||active[j].length===D)inc(st,'stream_simple_rank_elided');
    else{inc(st,'lift_face_rank_tests');inc(st,'stream_rank_tests');if(ER.normals(common(a,active[j]).map(k=>N[k]),D)!==D-1)continue}
    inc(st,'lift_edges');yield [u,arr[j][1]];
   }
  }
 }
}
module.exports={edges,common}
