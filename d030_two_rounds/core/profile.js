'use strict';
// Separate allocation sampling run, not used in official wall/RSS comparison.
const inspector=require('node:inspector'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const S=require('./solver'),K=require('./kinetic'),F=require('./fastclip'),C=require('./compact'),B=require('./edge-stream');
const mode=process.argv[2],dst=process.argv[3];process.env.D029_MODE=mode;process.env.D028_MODE='B';process.env.D027_MODE='B';process.env.D026_MODE='TSC';
const session=new inspector.Session();session.connect();const post=(m,p={})=>new Promise((res,rej)=>session.post(m,p,(e,r)=>e?rej(e):res(r)));
(async()=>{
 if(global.gc)global.gc();C.reset();
 let start=process.memoryUsage(),max={...start},hash=crypto.createHash('sha256'),edges=0,vertices=0,st={};
 await post('HeapProfiler.startSampling',{samplingInterval:8192,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
 let t=performance.now();
 for(let rep=0;rep<6;rep++)for(let d of [7,8,9]){
  let H=S.box(d),V=K.boxVertices(d);let a=Array(d+1).fill(0n),b=a.slice(),c=a.slice();a[0]=1n;a[1]=2n;a[d]=-1n;b[1]=1n;b[2]=-1n;c[3]=1n;
  let rows=[a,b,c];if(rep%2===0)rows.push(c.map(x=>-x)); // lower dimensional
  for(let r of rows){V=F.clip(V,H,r,d,st);H.push(r);vertices+=V.size;hash.update([...V.keys()].sort().join('|')+';')}
  let ee=[];for(let [u,v] of (C.enabled()?C:B).edges(V,H,d,st)){edges++;ee.push([u.join(','),v.join(',')].sort().join('|'))}hash.update(ee.sort().join(';'));
  let m=process.memoryUsage();for(let k of Object.keys(m))max[k]=Math.max(max[k],m[k]);
 }
 let elapsed=performance.now()-t,{profile}=await post('HeapProfiler.stopSampling'),frames=new Map(),total=0;
 function walk(n){let cf=n.callFrame,k=(path.basename(cf.url||'(runtime)')||'(runtime)')+':'+(cf.functionName||'(anonymous)')+':'+(cf.lineNumber+1);total+=n.selfSize||0;frames.set(k,(frames.get(k)||0)+(n.selfSize||0));for(let c of n.children||[])walk(c)}walk(profile.head);
 let output={mode,workload:'6 repeats x (7D,8D,9D), deterministic cuts, alternating lower dimensional',sampleInterval:8192,includeCollectedRequested:true,totalSampledBytes:total,sampleCount:profile.samples?.length??null,topFrames:[...frames].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([frame,bytes])=>({frame,bytes})),memoryStart:start,memorySampleMax:max,peakRSSBytes:process.resourceUsage().maxRSS*1024,elapsedMs:elapsed,edges,vertices,checksum:hash.digest('hex'),compactStats:C.metrics(),geometryStats:st};
 fs.writeFileSync(dst,JSON.stringify(output,null,2));fs.writeFileSync(dst+'.raw.json',JSON.stringify(profile));console.log(mode,total,edges,vertices,output.checksum,elapsed);session.disconnect()
})().catch(e=>{console.error(e);process.exitCode=1})
