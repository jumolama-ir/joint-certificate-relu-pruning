'use strict';
const S=require('./solver'),C=require('./fastclip'),K=require('./kinetic'),E=require('./edge-stream'),HY=require('./hybrid'),R=require('./reuse'),fs=require('fs');
const [,,ds,kind,sideKind,mode,out]=process.argv,D=+ds;process.env.D027_MODE='B';process.env.D026_MODE='TSC';
let H=S.box(D),V=K.boxVertices(D);
if(kind!=='box'){
 let r=Array.from({length:D+1},(_,i)=>i===D?2n:BigInt(i%5-2)),q=Array.from({length:D+1},(_,i)=>i===D?1n:BigInt(i%3-1));
 for(let z of [r,q]){V=C.clip(V,H,z,D,{});H.push(z)}
 if(kind==='degenerate'){let r=Array(D+1).fill(0n);r[0]=1n;for(let z of [r,r.map(x=>-x)]){V=C.clip(V,H,z,D,{});H.push(z)}}
}
let ids=new Map([...V.keys()].map((k,i)=>[k,i])),sign=null,opposite=sideKind!=='all';
if(opposite){sign=new Map();let r=sideKind==='thin'?Array(D).fill(1n).concat(BigInt(1-D)):Array.from({length:D+1},(_,i)=>i===D?0n:BigInt(i%2?1:-1));
 for(let [k,v] of V){let z=S.dot(r,v);sign.set(k,z>0n?1:z<0n?-1:0)}}
let st={},count=0,sum=0n,xor=0n,start=performance.now();
let gen=mode==='B'?E.edges(V,H,D,st,sign,opposite):HY.edges(V,H,D,st,sign,opposite,mode==='A'?'auto':mode==='S'?'sparse':mode==='D'?'dense':'pair');
for(let [u,v] of gen){let i=ids.get(u.join(',')),j=ids.get(v.join(',')),z=BigInt(Math.min(i,j)*V.size+Math.max(i,j)+1)*11400714819323198485n;count++;sum=BigInt.asUintN(64,sum+z);xor^=BigInt.asUintN(64,z)}
let ms=performance.now()-start;
fs.writeFileSync(out,JSON.stringify({D,kind,sideKind,mode,V:V.size,affineDim:S.rank([...V.values()])-1,positive:sign?[...sign.values()].filter(x=>x===1).length:null,negative:sign?[...sign.values()].filter(x=>x===-1).length:null,count,sum:String(sum),xor:String(xor),ms,peakRSSBytes:process.resourceUsage().maxRSS*1024,stats:st},null,2))
