'use strict';
// Timing model only; the chosen mode always invokes the corresponding exact certificate.
const fs=require('fs'),S=require('./solver'),P=require('./prefix');
const {Q,cmp,str}=S,Z=Q(0n),ONE=Q(1n);
const MODES=['full','prefix','cross'];
const inc=(st,k,n=1)=>st[k]=(st[k]||0)+n;
const chooseN=(n,k)=>{let a=1;for(let i=1;i<=k;i++)a*=((n-i+1)/i);return a};
const key=(e)=>[e.l,e.i,e.j,BigInt(e.delta).toString()].join(',');
function features(E,N,e,t,phase,round,remaining,mode){
 let H=N.slice(0,-1).reduce((s,x)=>s+x.b.length,0),d=E.d,R=E.refs.length,C=N.at(-1).b.length,rows=2*d+2*H;
 const work=2**H*Math.max(R,1)*(chooseN(rows,d)+chooseN(rows,d+1));
 const f=[d,H,Math.log1p(work)/3,Math.log1p(R),Math.log1p(E.pts.length)/2,Math.log1p(E.essential.length)/2,Math.log1p(C),
  e.l/(N.length-1),e.l===N.length-1?1:0,Number(t[0])/Number(t[1]),phase==='tune'?1:0,Math.log1p(round),
  Math.log1p(remaining)/2,mode==='full'?0:+E.rays.has(key(e)),mode==='cross'?Math.log1p(E.vertexMemo.size)/4:0];
 return f
}
function distance(a,b){let s=0;for(let i=0;i<a.length;i++)s+=(a[i]-b[i])**2;return Math.sqrt(s)}
class Policy{
 constructor(data){this.data=data;this.factor={full:1,prefix:1,cross:1};this.calls=0}
 predict(mode,f){
  const samples=this.data.samples[mode];if(!samples.length)return {cost:Infinity,distance:Infinity};
  const k=samples.map(x=>({x,d:distance(f,x.f)})).sort((a,b)=>a.d-b.d).slice(0,5);
  let w=0,j=0;for(let {x,d} of k){const a=1/(.15+d*d);w+=a;j+=a*Math.log(Math.max(.01,x.ms))}
  // Extrapolate bounded geometry-work ratio, retain uncertainty indicator.
  const nearest=k[0],scale=Math.min(8,Math.max(.125,Math.exp(3*(f[2]-nearest.x.f[2]))));
  return {cost:Math.exp(j/w)*this.factor[mode]*scale,distance:nearest.d}
 }
 choose(E,N,e,t,phase,round,remaining){
  const ray=E.rays.get(key(e));
  if(ray)return {mode:ray.dispatchMode||'cross',why:'existing exact ray',est:null};
  const rows=Object.fromEntries(MODES.map(m=>[m,this.predict(m,features(E,N,e,t,phase,round,remaining,m))]));
  // OOD: nearest calibration geometry/shape is distant; prefer cache for expensive geometry, otherwise baseline.
  if(Math.min(...MODES.map(m=>rows[m].distance))>2.5){
   return {mode:E.d>=4&&E.refs.length>=2?'cross':'full',why:'structural OOD fallback',est:rows}
  }
  let best=MODES.slice().sort((a,b)=>rows[a].cost-rows[b].cost)[0];
  // Avoid switching from available cache strategy for differences within 10%.
  if(rows.cross.cost<=1.10*rows[best].cost)best='cross';
  return {mode:best,why:'calibrated nearest-neighbor',est:rows}
 }
 observe(mode,est,ms){if(est&&Number.isFinite(est.cost)&&est.cost>0){let ratio=Math.max(.25,Math.min(4,ms/est.cost));this.factor[mode]*=Math.exp(.2*Math.log(ratio));this.factor[mode]=Math.max(.25,Math.min(4,this.factor[mode]));this.calls++}}
}
// Output edit: hidden geometry unchanged; E(t) convex, all point gaps affine.
// Start state already fully certified; only the exact endpoint need be tested.
// Retain the exact peak = max(start error, endpoint error). No cost model can authorize acceptance.
function outputExact(E,N,e,t,startError){
 inc(E.stats,'output_exact_calls');
 const cs=E.outputCells?E.outputCells(N,e,t):E.cells(S.make(N,E.d,e).filter(m=>S.possible(m,E.d)),t);
 // Hidden map unchanged by construction; assertion independently checks graph.
 if(S.graph(cs,E.d)!==E.G)throw Error('invalid output geometry');
 const err=E.error(cs,t);
 if(cmp(err,E.budget)>0)return {accepted:false,reason:'output endpoint budget'};
 for(let p of E.essential){inc(E.stats,'output_gap_checks');if(!P.good(N,e,t,p))return {accepted:false,reason:'output endpoint interval'};}
 return {accepted:true,reason:'accepted',peak:str(cmp(startError,err)>=0?startError:err),endpointError:str(err)}
}
function create(mode,calPath){return {mode,policy:mode==='adaptive'?new Policy(JSON.parse(fs.readFileSync(calPath))):null,records:[],dispatchMs:0}}
function ask(ctx,E,cur,e,t,phase,round,remaining,startError){
 // Shared necessary endpoint gate. Nothing downstream is asked if failed.
 E.reset(cur);
 let bad=E.rejectEndpoint(cur,e,t,false);if(bad!==null)return {accepted:false,reason:'endpoint margin',witness:bad};
 let t0=performance.now(),method=ctx.mode,why='fixed',est=null;
 if((ctx.mode==='adaptive'||ctx.mode==='cross-output'||ctx.mode==='kinetic'||ctx.mode==='branch'||ctx.mode==='local')&&e.l===cur.length-1){method='output';why='affine output proof'}
 else if(ctx.mode==='adaptive'){let q=ctx.policy.choose(E,cur,e,t,phase,round,remaining);method=q.mode;why=q.why;est=q.est}
 else if(ctx.mode==='cross-output')method='cross';
 const predictionTime=performance.now()-t0;ctx.dispatchMs+=predictionTime;
 const f=features(E,cur,e,t,phase,round,remaining,method),old=E.opt.cache;
 E.opt.cache=method==='cross'||method==='output'||method==='kinetic'||method==='branch'||method==='local';
 t0=performance.now();let r;
 try{
  if(method==='full'){
   let delta=BigInt(e.delta)*t[0];if(delta%t[1])throw Error('noninteger delta');
   const q={...e,delta:String(delta/t[1])};
   r=S.run(cur,E.d,q,E.budget,E.pts.map(x=>x.p),{fast:true,reference:E.ref});
   inc(E.stats,'full_calls');inc(E.stats,'full_minors',r.minors);r.reason=r.accepted?'accepted':'full rejected'
  }else if(method==='output')r=outputExact(E,cur,e,t,startError);
  else{
   r=E.ask(cur,e,t,true);const ray=E.rays.get(key(e));if(ray)ray.dispatchMode=method
  }
 }finally{E.opt.cache=old}
 const ms=performance.now()-t0;
 if(ctx.policy&&est)ctx.policy.observe(method,est[method],ms);
 ctx.records.push({phase,round,e,t:str(t),method,why,f,ms,dispatchMs:predictionTime,accepted:r.accepted,est,remaining});
 inc(E.stats,'dispatch_'+method);return r
}
module.exports={create,ask,features,Policy,outputExact,MODES};
