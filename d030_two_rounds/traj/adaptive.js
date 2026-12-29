'use strict';
// Exact cost-aware D028. All caps are accounted estimates, not V8/RSS guarantees.
const S=require('./solver'),ER=require('./exactrank'),STREAM=require('./edge-stream'),assert=require('node:assert/strict');
const MiB=1048576, now=()=>performance.now(), inc=(s,k,v=1)=>s[k]=(s[k]||0)+v;
const config=()=>({cap:+(process.env.D028_CAP_MIB||8)*MiB,min:+(process.env.D028_MIN_MIB||.5)*MiB,
 initial:+(process.env.D028_INITIAL_MIB||2)*MiB,soft:+(process.env.D028_SOFT_RSS_MIB||384)*MiB,
 window:+(process.env.D028_WINDOW||96),period:+(process.env.D028_SAMPLE_PERIOD||128),lambda:.05,memo:256*1024,memoN:512});
let cfg=config(),active=0,epoch='init',stats={},cache=new Map(),rows=new Map(),bins=new Map(),used=0,rowUsed=0,cap=0,pressure=false,global={},nCalls=0;
const mode=()=>process.env.D028_MODE||'B';
const enabled=()=>!active&&(mode()==='A'||mode()==='R');
const edgeEnabled=()=>enabled()&&mode()==='A';
const empty=()=>({n:0,hit:0,saved:0,over:0,admitted:0,evicted:0});
function reset(){cfg=config();stats={};cache.clear();rows.clear();bins.clear();used=rowUsed=0;cap=Math.min(cfg.cap,Math.max(Math.min(cfg.min,cfg.cap),cfg.initial));pressure=false;global=empty();nCalls=0;epoch='init';stats.cap_initial_units=cap;stats.cap_max_units=cap}
reset();
function metrics(){return {...stats,cache_live_units:used,row_live_units:rowUsed,cap_final_units:cap,pressure_active:pressure}}
function setEpoch(e){epoch=String(e)}
function withFresh(fn){active++;try{return fn()}finally{active--}}
function peak(){stats.cache_peak_units=Math.max(stats.cache_peak_units||0,used);stats.row_peak_units=Math.max(stats.row_peak_units||0,rowUsed);stats.total_peak_units=Math.max(stats.total_peak_units||0,used+rowUsed);stats.cap_max_units=Math.max(stats.cap_max_units||0,cap)}
function evict(){let k=cache.keys().next().value;if(k===undefined)return;used-=cache.get(k).w;cache.delete(k);inc(stats,'cut_evictions');global.evicted++}
function resize(v){v=Math.round(Math.max(Math.min(cfg.min,cfg.cap),Math.min(cfg.cap,v)));if(v!==cap){inc(stats,v>cap?'cap_grow':'cap_shrink');cap=v}while(used>cap)evict();peak()}
function clearRow(){rows.clear();rowUsed=0}
function checkRSS(){let rss=process.memoryUsage.rss();inc(stats,'rss_samples');stats.sampled_rss_peak=Math.max(stats.sampled_rss_peak||0,rss);
 if(rss>cfg.soft){if(!pressure)inc(stats,'pressure_enter');pressure=true;resize(cfg.min);while(cache.size)evict();clearRow()}
 else if(pressure&&rss<.85*cfg.soft){pressure=false;inc(stats,'pressure_exit')}
}
function adjust(){let g=global;if(g.n<cfg.window)return;
 let gain=g.saved-g.over-cfg.lambda*g.admitted/MiB;inc(stats,'budget_windows');inc(stats,'window_net_ms',gain);
 if(gain>0&&g.hit/g.n>=.20&&g.evicted>0&&!pressure)resize(cap*1.5);
 else if(gain<=0||g.hit/g.n<.08)resize(cap*.65);
 global=empty()
}
function rowKey(r){let e=rows.get(r);if(e){rows.delete(r);rows.set(r,e);inc(stats,'row_memo_hits');return e.k}
 let g=r.reduce(S.gcd,0n),k=g?r.map(x=>x/g).join(','):'',w=128+4*k.length+32*r.length;
 if(w<=cfg.memo){while(rows.size&&(rows.size>=cfg.memoN||rowUsed+w>cfg.memo)){let q=rows.keys().next().value;rowUsed-=rows.get(q).w;rows.delete(q)}
 rows.set(r,{k,w});rowUsed+=w;peak()}return k}
function key(H,r,d){return d+':'+[...new Set([...H,r].map(rowKey).filter(Boolean))].sort().join('|')}
function valueWeight(k,V){let w=128+2*k.length;for(let [s,v] of V)w+=128+4*s.length+32*v.length;return w}
function binFor(d,n){let k=d+':'+Math.floor(Math.log2(n)),b=bins.get(k);if(!b){if(bins.size>=128)bins.delete(bins.keys().next().value);b={...empty(),cool:0};bins.set(k,b)}return b}
function binFinish(b){if(b.n<cfg.window)return;
 let gain=b.saved-b.over-cfg.lambda*b.admitted/MiB;inc(stats,'policy_windows');inc(stats,'policy_net_ms',gain);
 // Negative observed value -> bounded cooldown; periodic new evidence remains possible.
 let cool=gain<=0?cfg.window:0;if(cool)inc(stats,'policy_cooldowns');
 Object.assign(b,empty(),{cool});}
function clip(V,H,r,d,st,raw){
 if(!enabled()||d<5||V.size<16)return raw();
 nCalls++;if(nCalls===1||nCalls%cfg.period===0)checkRSS();
 if(pressure){inc(stats,'pressure_bypass');return raw()}
 let b=binFor(d,V.size);if(b.cool>0){b.cool--;inc(stats,'policy_bypass');return raw()}
 const t=now(),k=key(H,r,d),e=cache.get(k);let over=0,out,admitted=0,saved=0;
 b.n++;global.n++;inc(stats,'cut_lookups');
 if(e){cache.delete(k);cache.set(k,e);out=e.v;saved=e.missMs;inc(stats,'cut_hits');if(e.epoch!==epoch)inc(stats,'cross_epoch_hits');over=now()-t;
 }else{
  inc(stats,'cut_misses');over=now()-t;let t0=now();out=raw();let miss=now()-t0;
  t0=now();let w=valueWeight(k,out);if(w<=cap&&miss>=.005){while(cache.size&&used+w>cap)evict();cache.set(k,{v:out,w,missMs:miss,epoch});used+=w;admitted=w;peak();inc(stats,'cut_admissions');inc(stats,'admitted_units',w)}else inc(stats,'admission_reject');
  over+=now()-t0;inc(stats,'miss_compute_ms',miss)
 }
 if(e){b.hit++;global.hit++}for(let z of [b,global]){z.saved+=saved;z.over+=over;z.admitted+=admitted}
 inc(stats,'lookup_maintenance_ms',over);inc(stats,'estimated_avoided_clip_ms',saved);binFinish(b);adjust();return out
}
function* pairEdges(V,H,d,st,side,opposite){
 const N=S.uniqueRows(H).filter(r=>r.slice(0,d).some(Boolean)),arr=[...V],n=arr.length;
 let a=[],P=[],M=[],Z=[];
 for(let i=0;i<n;i++){let ids=[];for(let j=0;j<N.length;j++)if(S.dot(N[j],arr[i][1])===0n)ids.push(j);assert(ids.length>=d);a.push(ids);
 let q=side?.get(arr[i][0])||0;(q===1?P:q===-1?M:Z).push(i)}
 // No pair duplication; exact same rank condition as D026. on-plane pairs only for lift.
 function* test(i,j){let I=STREAM.common(a[i],a[j]);inc(st,'dual_pair_candidates');if(I.length<d-1)return;
 if(a[i].length!==d&&a[j].length!==d){inc(st,'dual_pair_rank_tests');if(ER.normals(I.map(k=>N[k]),d)!==d-1)return}inc(st,'lift_edges');yield [arr[Math.min(i,j)][1],arr[Math.max(i,j)][1]]}
 for(let i of P)for(let j of M)yield* test(i,j);
 if(!opposite)for(let [idx,i] of Z.entries()){for(let j of P)yield* test(i,j);for(let j of M)yield* test(i,j);for(let l=idx+1;l<Z.length;l++)yield* test(i,Z[l])}
}
function choice(n,m,d,p,q,z,opposite){
 if(n<64||p*q===0&&opposite)return 'stream';
 const L=Math.ceil(n/32),pairs=p*q+(opposite?0:z*(n-z)+z*(z-1)/2);
 const wd=n*L/2,baseTime=10e-6*(n*m+wd*(2*d+2)),pairTime=10e-6*(n*m+pairs*(2*d+2));
 const baseMem=4*(m+3)*L+n*(32+8*d)+4*(d+1),pairMem=n*(48+8*d);
 // Strict margin on uncertain pair cost; memory penalty discourages larger workspace.
 const sb=baseTime+cfg.lambda*baseMem/MiB,sp=pairTime+cfg.lambda*pairMem/MiB;
 return pairs<=.55*wd&&sp<sb?'pair':'stream'
}
function* edges(V,H,d,st,side=null,opp=false,force='auto'){
 if(!edgeEnabled()&&force==='auto'){yield* STREAM.edges(V,H,d,st,side,opp);return}
 let p=0,q=0,z=0;for(let k of V.keys()){let s=side?.get(k)||0;if(s===1)p++;else if(s===-1)q++;else z++}
 let s=force==='auto'?choice(V.size,H.length,d,p,q,z,opp):force;
 inc(stats,s==='pair'?'edge_pair_calls':'edge_stream_calls');inc(st,s==='pair'?'dual_pair_calls':'dual_stream_calls');
 if(s==='pair')yield* pairEdges(V,H,d,st,side,opp);else yield* STREAM.edges(V,H,d,st,side,opp)
}
module.exports={reset,enabled,edgeEnabled,metrics,setEpoch,withFresh,clip,edges,choice,key,config};
