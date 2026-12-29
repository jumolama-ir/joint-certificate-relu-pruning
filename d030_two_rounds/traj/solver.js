const S=(()=>{
const gcdBase=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b){[a,b]=[b,a%b]}return a};
const gcdFast=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;if(a===1n||b===1n)return 1n;while(b){let r=a%b;a=b;b=r;if(b===1n)return 1n}return a};
const gcd=process.env.D030_CORE==='0'?gcdBase:gcdFast;
const QBase=(p,q=1n)=>{if(q<0n){p=-p;q=-q}const g=gcd(p,q);return [p/g,q/g]};
const QFast=(p,q=1n)=>{if(q<0n){p=-p;q=-q}if(q===1n)return [p,1n];if(p===0n&&q!==0n)return [0n,1n];const g=gcd(p,q);return g===1n?[p,q]:[p/g,q/g]};
const Q=process.env.D030_CORE==='0'?QBase:QFast;
const cmpBase=(a,b)=>a[0]*b[1]<b[0]*a[1]?-1:a[0]*b[1]>b[0]*a[1]?1:0;
const cmpFast=(a,b)=>{if(a[1]===b[1]&&a[1]>0n)return a[0]<b[0]?-1:a[0]>b[0]?1:0;let x=a[0]*b[1],y=b[0]*a[1];return x<y?-1:x>y?1:0};
const cmp=process.env.D030_CORE==='0'?cmpBase:cmpFast;
const mid=(a,b)=>Q(a[0]*b[1]+b[0]*a[1],2n*a[1]*b[1]);
const str=a=>a[0]+"/"+a[1];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0n);
const zero=n=>Array(n).fill(0n);
const det=M=>{let a=M.map(r=>r.slice()),s=1n,p=1n,n=a.length;for(let i=0;i<n-1;i++){let k=i;while(k<n&&a[k][i]===0n)k++;if(k===n)return 0n;if(k!==i){[a[k],a[i]]=[a[i],a[k]];s=-s}let v=a[i][i];for(let j=i+1;j<n;j++){for(let l=i+1;l<n;l++)a[j][l]=(a[j][l]*v-a[j][i]*a[i][l])/p;a[j][i]=0n}p=v}return s*a[n-1][n-1]};
function* choose(n,k,start=0,pre=[]){if(!k){yield pre;return}for(let i=start;i<=n-k;i++)yield*choose(n,k-1,i+1,[...pre,i])}
const rank=M=>{if(!M.length)return 0;let a=M.map(r=>r.slice()),r=0;for(let j=0;j<a[0].length&&r<a.length;j++){let k=r;while(k<a.length&&!a[k][j])k++;if(k===a.length)continue;[a[r],a[k]]=[a[k],a[r]];for(let i=r+1;i<a.length;i++)if(a[i][j]){let v=a[i][j],u=a[r][j];a[i]=a[i].map((x,l)=>x*u-v*a[r][l]);let g=a[i].reduce(gcd,0n);if(g)a[i]=a[i].map(x=>x/g)}r++}return r};
const mk=(d,shape,seed=1)=>{let s=seed;function rand(){s=(Math.imul(s,1664525)+1013904223)>>>0;return (s>>>16)%5-2}let p=d;return [...shape,2].map((n,l)=>{let W=Array.from({length:n},()=>Array.from({length:p},()=>BigInt(rand()))),b=Array.from({length:n},()=>BigInt(rand()));p=n;return {W,b}})};
function template(N,d,mask,edit,end){let a=Array.from({length:d},(_,i)=>{let row=zero(d+1);row[i]=1n;return row}),rows=[],bits=[],k=0;for(let l=0;l<N.length;l++){let {W,b}=N[l],out=W.map((w,i)=>{let r=zero(d+1);r[d]=b[i];if(edit&&end&&edit&&l===edit.l&&i===edit.i&&edit.j===-1)r[d]=edit.delta===undefined?0n:b[i]+BigInt(edit.delta);for(let j=0;j<w.length;j++){let v=edit&&end&&edit&&l===edit.l&&i===edit.i&&j===edit.j?(edit.delta===undefined?0n:w[j]+BigInt(edit.delta)):w[j];for(let h=0;h<=d;h++)r[h]+=v*a[j][h]}return r});if(l===N.length-1)return {rows,bits,out};a=out.map(r=>{let z=Math.floor(mask/2**k++)%2;bits.push(z);rows.push(z?r:r.map(x=>-x));return z?r:zero(d+1)})}}
function box(d){let rows=[];for(let j=0;j<d;j++)for(let s of [-1n,1n]){let r=zero(d+1);r[j]=s;r[d]=1n;rows.push(r)}return rows}
function make(N,d,edit){let H=N.slice(0,-1).reduce((s,l)=>s+l.b.length,0), B=box(d);if(H>20)throw new RangeError('Prototype template cap: H <= 20 (practical limit much lower)');return Array.from({length:2**H},(_,mask)=>{let a=template(N,d,mask,edit,0),b=template(N,d,mask,edit,1);return {mask,bits:a.bits,A:B.concat(a.rows),B:B.concat(b.rows),O:a.out,P:b.out}})}
const interp=(a,b,t)=>a.map((x,i)=>x*(t[1]-t[0])+b[i]*t[0]);
function vertices(rows,d){let vs=new Map();for(let I of choose(rows.length,d)){let M=I.map(i=>rows[i]), den=det(M.map(r=>r.slice(0,d)));if(!den)continue;let p=Array.from({length:d},(_,j)=>det(M.map(r=>r.slice(0,d).map((x,k)=>k===j?-r[d]:x))));let v=p.concat(den);if(den<0n)v=v.map(x=>-x);if(rows.some(r=>dot(r,v)<0n))continue;let g=v.reduce(gcd,0n);v=v.map(x=>x/g);vs.set(v.join(","),v)}return vs}
const rowAt=(m,t)=>m.A.map((r,i)=>interp(r,m.B[i],t));
function cells(T,d,t){let cs=[];for(let m of T){let rows=rowAt(m,t);if(m.bits.some((z,i)=>z&&rows[2*d+i].every(x=>x===0n)))continue;let vs=vertices(rows,d);if(rank([...vs.values()])===d+1)cs.push({m,rows,vs})}return cs}
function graph(cs,d){let edges=[];for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){let a=cs[i],b=cs[j],common=[...a.vs].filter(([k])=>b.vs.has(k)).map(([k,v])=>v);if(rank(common)===d)edges.push([a.m.mask,b.m.mask])}return JSON.stringify([cs.map(c=>c.m.mask),edges])}
function addRoot(a,b,R){if(a===b)return;let t=Q(-a,b-a);if(cmp(t,[0n,1n])>0&&cmp(t,[1n,1n])<0)R.set(str(t),t)}
function events(A,B,d,R,stats,memo){let n=A.length,moving=A.map((r,i)=>r.some((v,j)=>v!==B[i][j]));
for(let k of [d,d+1]){
 let L=A.map(r=>r.slice(0,k)),U=B.map(r=>r.slice(0,k));
 let ids=memo?L.map((r,i)=>{
   let pair=r.concat(U[i]);let g=pair.reduce(gcd,0n);if(!g)return -1;
   if(pair.find(x=>x)<0n)g=-g;
   let h=pair.map(x=>x/g).join(',');
   if(!memo.rows.has(h))memo.rows.set(h,memo.rows.size);
   return memo.rows.get(h)
 }):null;
 for(let I of choose(n,k)){
   if(!I.some(i=>moving[i]))continue;
   if(memo){
     let z=I.map(i=>ids[i]).sort((a,b)=>a-b);
     if(z[0]===-1||new Set(z).size<k){stats.zeroSkipped++;continue}
     let key=k+':'+z.join(',');
     if(memo.seen.has(key)){stats.reused++;continue}memo.seen.add(key);
   }
   let a=det(I.map(i=>L[i])),b=det(I.map(i=>U[i]));stats.minors++;addRoot(a,b,R)
 }
}}
function possible(m,d){
 return !m.A.slice(2*d).some((a,i)=>{
  const b=m.B[2*d+i],max=r=>r[d]+r.slice(0,d).reduce((s,x)=>s+(x<0n?-x:x),0n);
  return (max(a)<0n&&max(b)<0n)||(m.bits[i]&&a.every(x=>!x)&&b.every(x=>!x))
 })
}
function uniqueRows(rows){let m=new Map();for(let r of rows){
 const g=r.reduce(gcd,0n);if(g){let z=r.map(x=>x/g);m.set(z.join(','),z)}
 }return [...m.values()];
}
function errAt(T,refs,d,t,cs,fast=false){let best=Q(0n);for(let c of cs){let m=c.m;for(let ref of refs){let rows=c.rows.concat(ref.rows.slice(2*d));let vs=vertices(fast?uniqueRows(rows):rows,d);for(let v of vs.values())for(let j=0;j<m.O.length;j++){let delta=interp(m.O[j],m.P[j],t).map((x,k)=>x-ref.m.O[j][k]*t[1]);let n=dot(delta,v);let e=Q(n<0n?-n:n,t[1]*v[d]);if(cmp(e,best)>0)best=e}}}return best}
function forward(N,x,edit,t,xd=1n){let a=x.map(v=>v*t[1]),den=xd*t[1];for(let l=0;l<N.length;l++){let {W,b}=N[l],out=W.map((w,i)=>{let z=b[i]*den*t[1];if(edit&&l===edit.l&&i===edit.i&&edit.j===-1)z=(b[i]*t[1]+(edit.delta===undefined?-b[i]:BigInt(edit.delta))*t[0])*den;for(let j=0;j<w.length;j++){let weight=w[j]*t[1];if(edit&&l===edit.l&&i===edit.i&&j===edit.j)weight=w[j]*t[1]+(edit.delta===undefined?-w[j]:BigInt(edit.delta))*t[0];z+=weight*a[j]}return z});den*=t[1];a=l===N.length-1?out:out.map(v=>v>0n?v:0n)}return a.map(v=>Q(v,den))}
function run(N,d,edit,budget=Q(1n),points=[],options={}){
 let start=performance.now(),stats={minors:0,zeroSkipped:0,reused:0},T=make(N,d,edit);
 let ref=options.reference??N, R=new Map([['0/1',Q(0n)],['1/1',Q(1n)]]),RT=ref===N?T:make(ref,d,null);
 let refs=cells(RT,d,Q(0n)),g=graph(refs,d),allTemplates=T.length;
 if(options.fast)T=T.filter(m=>possible(m,d));
 let cached=new Map(),cellHits=0;
 if(options.fast&&ref===N)cached.set('0/1',refs);
 function cellAt(t){
  if(!options.fast)return cells(T,d,t);
  const k=str(t);if(cached.has(k)){cellHits++;return cached.get(k)}
  const out=cells(T,d,t);cached.set(k,out);return out
 }
 let memo=options.fast?{rows:new Map(),seen:new Set()}:null;
 for(let m of T)events(m.A,m.B,d,R,stats,memo);
 let graphEvents=[...R.values()].sort(cmp),graphChecks=0,topology=true,topBad=null;
 for(let k=0;k<graphEvents.length;k++)for(let t of k?[mid(graphEvents[k-1],graphEvents[k]),graphEvents[k]]:[graphEvents[k]]){
  graphChecks++;
  if(graph(cellAt(t),d)!==g){topology=false;if(!topBad)topBad=str(t)}
 }
 let graphMs=performance.now()-start;
 for(let m of T)for(let rr of refs){let fixed=rr.rows.slice(2*d);events(m.A.concat(fixed),m.B.concat(fixed),d,R,stats,memo)}
 let roots=[...R.values()].sort(cmp),peak=Q(0n),endpoint=Q(0n);
 for(let t of roots){let e=errAt(T,refs,d,t,cellAt(t),options.fast);if(cmp(e,peak)>0)peak=e;if(t[0]===t[1])endpoint=e}
 let functionMs=performance.now()-start-graphMs,margin=true,marginChecks=0;
 for(let point of points){
  const x=Array.isArray(point)?point:point.n,xd=Array.isArray(point)?1n:point.d;
  const logits=z=>z.length===1?[Q(0n),z[0]]:z;
  const orig=logits(forward(ref,x,null,Q(0n),xd));let w=0;
  for(let i=1;i<orig.length;i++)if(cmp(orig[i],orig[w])>0)w=i;
  const gap=(v,i)=>Q(v[w][0]*v[i][1]-v[i][0]*v[w][1],v[w][1]*v[i][1]);
  let origGap=null;
  for(let i=0;i<orig.length;i++)if(i!==w){const v=gap(orig,i);if(origGap===null||cmp(v,origGap)<0)origGap=v;}
  let P=new Map([['0/1',Q(0n)],['1/1',Q(1n)]]);
  for(let m of T)for(let j=2*d;j<m.A.length;j++)addRoot(dot(m.A[j],x.concat(xd)),dot(m.B[j],x.concat(xd)),P);
  for(let t of P.values()){
   let v=logits(forward(N,x,edit,t,xd));marginChecks++;
   for(let i=0;i<v.length;i++)if(i!==w){const z=gap(v,i);if((i<w&&z[0]<=0n)||cmp(z,Q(origGap[0],2n*origGap[1]))<0)margin=false}
  }
 }
 return {d,widths:N.slice(0,-1).map(l=>l.b.length),edit,templates:allTemplates,activeTemplates:T.length,refCells:refs.length,graphEvents:graphEvents.length,graphChecks,overlayEvents:roots.length,minors:stats.minors,minorCacheHits:stats.reused,knownZeroMinors:stats.zeroSkipped,cellCacheHits:cellHits,topology,topBad,peak:str(peak),endpointError:str(endpoint),budget:str(budget),functional:cmp(peak,budget)<=0,margin,marginChecks,accepted:topology&&cmp(peak,budget)<=0&&margin,graphMs,functionMs,ms:performance.now()-start}
}
function initRank(ref,d){
 const refs=cells(make(ref,d,null),d,Q(0n)), g=graph(refs,d);
 let lower=Array(ref.at(-1).b.length).fill(null),upper=lower.slice();
 for(let C of refs)for(let v of C.vs.values())for(let i=0;i<lower.length;i++){
  const z=Q(dot(C.m.O[i],v),v[d]);
  if(lower[i]===null||cmp(z,lower[i])<0)lower[i]=z;
  if(upper[i]===null||cmp(z,upper[i])>0)upper[i]=z;
 }
 let scale=Q(0n);
 for(let i=0;i<lower.length;i++){const [a,b]=lower[i],[c,e]=upper[i];let range=Q(c*b-a*e,b*e);if(cmp(range,scale)>0)scale=range}
 return {refs,g,scale};
}
function endpoint(refRank,N,d,e){
 const T=make(N,d,e), cs=cells(T,d,Q(1n));
 if(graph(cs,d)!==refRank.g)return null;
 return errAt(T,refRank.refs,d,Q(1n),cs,true);
}
return {Q,cmp,str,run,mk,make,cells,graph,forward,det,rank,vertices,box,addRoot,dot,initRank,endpoint,choose,gcd,interp,rowAt,possible,uniqueRows,errAt,events,template,mid}
})();

module.exports=S;
