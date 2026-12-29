'use strict';
// Merge D-020 candidate pruning and D-018 dyadic microtuning in high-dimensional exact prototype.
const fs=require('fs'), assert=require('node:assert/strict'),S=require('./solver'),P=require('./prefix'),D=require('./dispatch'),K=require('./kinetic'),B=require('./branch'),L=require('./local');
const R27=require('./reuse'),A28=require('./adaptive'),C29=require('./compact');
const {Q,cmp,str}=S,Z=Q(0n),ONE=Q(1n);
const max=(a,b)=>cmp(a,b)>=0?a:b;
const from=L=>L.map(W=>({W:W.map(w=>w.slice(0,-1).map(BigInt)),b:W.map(w=>BigInt(w.at(-1)))}));
const edges=N=>N.slice(0,-1).flatMap((L,l)=>L.W.flatMap((w,i)=>w.flatMap((x,j)=>x===0n?[]:[{l,i,j}])));
const support=N=>N.flatMap((L,l)=>L.W.flatMap((w,i)=>[...w.flatMap((x,j)=>x===0n?[]:[{l,i,j}]),{l,i,j:-1}]));
const get=(N,e)=>e.j===-1?N[e.l].b[e.i]:N[e.l].W[e.i][e.j];
const edgeCmp=(a,b)=>a.l-b.l||a.i-b.i||(a.j===-1?1e6:a.j)-(b.j===-1?1e6:b.j);
const predict=(N,p)=>{let y=S.forward(N,p.n,null,Z,p.d);return y.reduce((w,z,i)=>cmp(z,y[w])>0?i:w,0)};
const expand=N=>N.map((m,k)=>({W:m.W.map(w=>w.map(x=>16n*x)),b:m.b.map(x=>x*16n**BigInt(k+1))}));
function floatForward(N,p,den){
 let a=p.map(Number).map(x=>x/64);
 for(let l=0;l<N.length;l++){
  const m=N[l];
  a=m.W.map((w,i)=>Number(m.b[i])/den**(l+1)+w.reduce((z,x,j)=>z+Number(x)/den*a[j],0));
  if(l<N.length-1)a=a.map(x=>Math.max(0,x))
 }
 return a
}
function loss(N,model,ids,den){
 let sum=0;
 for(let i of ids){let z=floatForward(N,model.X[i],den),m=Math.max(...z);sum+=m+Math.log(z.reduce((n,x)=>n+Math.exp(x-m),0))-z[model.y[i]]}
 return sum/ids.length
}
function accuracy(N,model,ids,pts){let pred=ids.map(i=>predict(N,pts[i]));return {pred,correct:pred.reduce((n,c,j)=>n+ +(c===model.y[ids[j]]),0)}}
function run(model,mode,maxRounds=6,calPath){
 R27.clear();A28.reset();C29.reset();R27.setEpoch('init');A28.setEpoch('init');let ctx=D.create(mode,calPath),startError=Z;
 let d=model.d,ref=from(model.L),pts=model.X.map(p=>({n:p.map(BigInt),d:BigInt(model.input_den)})),train=model.splits.train.map(i=>pts[i]),t0=performance.now();
 let R=mode==='local'?L.rankRef(ref,d):mode==='branch'?B.rankRef(ref,d):S.initRank(ref,d),scale=R.scale,budget=scale[0]===0n?Q(32n**BigInt(ref.length),10n):Q(scale[0],10n*scale[1]);
 let Engine=mode==='local'?L.Engine:mode==='branch'?B.Engine:mode==='kinetic'?K.Engine:P.Engine;let E=new Engine(ref,d,train,budget,{cache:['cross','cross-output','adaptive','kinetic','branch','local'].includes(mode)}),cur=ref,prune=[],pruneLog=[],tune=[],tuneLog=[],peak=Z,initial=edges(ref).length;
 for(let round=0;round<Math.min(Number(process.env.D026_MAX_PRUNE??3),Math.floor(initial/2));round++){
  R27.setEpoch('prune-'+round);A28.setEpoch('prune-'+round);E.reset(cur);let ranked=[];
  for(let e of edges(cur)){
   e={...e,delta:String(-get(cur,e))};
   const r=E.endpoint(cur,e);
   if(r.reject){pruneLog.push({round,e,accepted:false,reason:r.reject});continue}
   ranked.push({e,error:r.error,mag:get(cur,e)<0n?-get(cur,e):get(cur,e)});
  }
  ranked.sort((a,b)=>cmp(a.error,b.error)|| (a.mag<b.mag?-1:a.mag>b.mag?1:0)||edgeCmp(a.e,b.e));
  let ok=false;
  for(let [idx,{e,error}] of ranked.entries()){
   let r=D.ask(ctx,E,cur,e,ONE,'prune',round,ranked.length-idx,startError);pruneLog.push({round,e,accepted:r.accepted,reason:r.reason,peak:r.peak??null});
   if(r.accepted){assert.equal(r.endpointError,str(error));prune.push({e,peak:r.peak,endpointError:r.endpointError});cur=P.mutate(cur,e);startError=Q(...r.endpointError.split('/').map(BigInt));peak=max(peak,Q(...r.peak.split('/').map(BigInt)));ok=true;break}
  }
  if(!ok)break
 }
 if(E.cacheStats)E.cacheStats();let t1=performance.now(),pruneStats=E.stats,pruneNNZ=edges(cur).length,prunePeak=peak;
 // Exactly rescale all layers from 32 to 512; bias scaled by (512/32)^(layer+1).
 const fac=16n**BigInt(ref.length);ref=expand(ref);cur=expand(cur);budget=Q(budget[0]*fac,budget[1]);peak=Q(peak[0]*fac,peak[1]);scale=Q(scale[0]*fac,scale[1]);startError=Q(startError[0]*fac,startError[1]);
 R27.setEpoch('tune-init');A28.setEpoch('tune-init');let A=new Engine(ref,d,train,budget,{cache:['cross','cross-output','adaptive','kinetic','branch','local'].includes(mode)});const fixed=support(cur),tr=model.splits.train,va=model.splits.validation,te=model.splits.test;
 let currentLoss=loss(cur,model,tr,512),v=accuracy(cur,model,va,pts).correct,vLoss=loss(cur,model,va,512);
 let best=cur,bestV=v,bestL=vLoss,bestStep=0,trace=[{n:0,trainLoss:currentLoss,valCorrect:v,valLoss:vLoss}],allPeak=peak,bestPeak=peak,evals=0,checks=0,skips=0;
 for(let round=0;round<maxRounds;round++){
  R27.setEpoch('tune-'+round);A28.setEpoch('tune-'+round);A.reset(cur);let ranked=[],upper=new Map();
  for(let e of fixed)for(let m of [1,2,4,8,16,32])for(let n of [-m,m]){
   const old=get(cur,e);if(e.j!==-1&&old*(old+BigInt(n))<=0n)continue;
   let delta=BigInt(n)*(e.j===-1?512n**BigInt(e.l):1n);
   const cand=P.mutate(cur,{...e,delta:String(delta)}),L=loss(cand,model,tr,512);evals++;
   if(currentLoss-L>1e-12)ranked.push({e,n,L,delta});
  }
  ranked.sort((a,b)=>a.L-b.L||edgeCmp(a.e,b.e)||a.n-b.n);
  let ok=false;
  for(let [idx,a] of ranked.entries()){
   const e=a.e,key=[e.l,e.i,e.j,Math.sign(a.n)].join(',');
   if(upper.has(key)&&Math.abs(a.n)>=upper.get(key)){skips++;tuneLog.push({round,e,n:a.n,reason:'larger failed prefix',accepted:false});continue}
   let base=get(cur,e),mx=Math.max(...[1,2,4,8,16,32].filter(m=>e.j===-1||base*(base+BigInt(Math.sign(a.n)*m))>0n));
   let rayDelta=BigInt(Math.sign(a.n)*mx)*(e.j===-1?512n**BigInt(e.l):1n),ray={...e,delta:String(rayDelta)},t=Q(BigInt(Math.abs(a.n)),BigInt(mx));
   checks++;let r=D.ask(ctx,A,cur,ray,t,'tune',round,ranked.length-idx,startError);tuneLog.push({round,e,n:a.n,accepted:r.accepted,reason:r.reason,peak:r.peak??null});
   if(!r.accepted){upper.set(key,Math.abs(a.n));continue}
   cur=P.mutate(cur,ray,t);startError=Q(...r.endpointError.split('/').map(BigInt));currentLoss=a.L;allPeak=max(allPeak,Q(...r.peak.split('/').map(BigInt)));tune.push({e,n:a.n,delta:String(a.delta),peak:r.peak,endpointError:r.endpointError});
   const v=accuracy(cur,model,va,pts).correct,L=loss(cur,model,va,512);trace.push({n:tune.length,trainLoss:currentLoss,valCorrect:v,valLoss:L});
   if(v>bestV||v===bestV&&L<bestL){best=cur;bestV=v;bestL=L;bestStep=tune.length;bestPeak=allPeak}
   ok=true;break
  }
  if(!ok)break
 }
 if(A.cacheStats)A.cacheStats();let t2=performance.now(),refTest=accuracy(ref,model,te,pts),test=accuracy(best,model,te,pts);
 assert.equal(edges(best).length,pruneNNZ);assert(cmp(allPeak,budget)<=0);assert(cmp(bestPeak,budget)<=0);
 if(process.env.D025_CHECKPOINT)fs.writeFileSync(process.env.D025_CHECKPOINT,JSON.stringify({totalMs:t2-t0,pruneMs:t1-t0,tuneMs:t2-t1,prune:prune.length,tune:tune.length,bestStep,final:P.modelKey(best)}));
 const verifyStart=performance.now();let err,verifyStats={};
 if(mode==='local'){let v=C29.withFresh(()=>A28.withFresh(()=>R27.withFresh(()=>L.verifyFinal(ref,best,d,train,budget))));err=v.err;verifyStats=v.stats}
 else {const ep=S.initRank(ref,d),cs=S.cells(S.make(best,d,null),d,Z);
 assert.equal(S.graph(cs,d),ep.g);err=S.errAt(null,ep.refs,d,Z,cs,true);assert(cmp(err,budget)<=0);
 for(let p of P.targets(ref,train))assert(P.good(best,null,Z,p));}
 const verifyMs=performance.now()-verifyStart;
 return {d029Mode:process.env.D029_MODE||'B',compactStats:C29.metrics(),d028Mode:process.env.D028_MODE||'B',adaptiveStats:A28.metrics(),d027Mode:process.env.D027_MODE||'HCR',edgeMode:process.env.D026_MODE||'TSC',maxPrune:Number(process.env.D026_MAX_PRUNE??3),name:model.name,d,seed:model.seed,widths:model.L.slice(0,-1).map(x=>x.length),mode,maxRounds,initial,pruneNNZ,prune,pruneLog,tune,tuneLog,bestStep,trace,test,refTest,final:P.modelKey(best),budget:str(budget),prunePeak:str(prunePeak),pathPeak:str(bestPeak),exploredPeak:str(allPeak),endpointError:str(err),rankEvals:evals,tuneChecks:checks,tuneSkips:skips,pruneMs:t1-t0,tuneMs:t2-t1,totalMs:t2-t0,pruneStats,tuneStats:A.stats,dispatchRecords:ctx.records,dispatchMs:ctx.dispatchMs,policyFactors:ctx.policy?.factor??null,verifyMs,verifyStats,peakRSSBytes:process.resourceUsage().maxRSS*1024}
}
module.exports={run};
if(require.main===module){const [,,src,dst,mode,rounds,calPath]=process.argv;
const r=run(JSON.parse(fs.readFileSync(src)),mode,Number(rounds||6),calPath);fs.writeFileSync(dst,JSON.stringify(r,null,2));console.log(JSON.stringify({name:r.name,d:r.d,seed:r.seed,mode,prune:r.prune.length,tune:r.tune.length,best:r.bestStep,totalMs:r.totalMs,pruneMs:r.pruneMs,tuneMs:r.tuneMs,tuneChecks:r.tuneChecks,pruneStats:r.pruneStats,tuneStats:r.tuneStats}))}
