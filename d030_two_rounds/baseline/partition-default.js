'use strict';
// Deterministic stress search of model families, only intended to exercise the default partition policy;
// not a performance sample and not used to retune the trained-model benchmark.
const S=require('./solver'),B=require('./branch'),L=require('./local'),G=require('./geometry'),C=require('./fastclip'),assert=require('node:assert/strict'),fs=require('fs');
const {Q,mid,str}=S,Z=Q(0n),ONE=Q(1n);
const cost=(T,d,lo,hi)=>T.reduce((n,m)=>n+G.binom(m.A.filter((r,i)=>G.mayTight([r,m.B[i]],hi,d,lo)).length,d),0);
let cases=[],searched=0;
for(let d of [3,4,5])for(let seed=111;seed<=190&&cases.length<2;seed++){
 let N=S.mk(d,d===3?[3,2]:[2,2],seed),e={l:0,i:0,j:-1,delta:'8'},T=G.movingTemplates(N,d,e,ONE,{},Z,C.clip),work=cost(T,d,Z,ONE);searched++;
 if(T.length<4||work<=2000)continue;
 let md=Q(1n,2n),a=cost(G.movingTemplates(N,d,e,md,{},Z,C.clip),d,Z,md),b=cost(G.movingTemplates(N,d,e,ONE,{},md,C.clip),d,md,ONE);
 if(a+b>1.8*work||Math.min(a,b)>=.85*work||Math.max(a,b)>work)continue;
 let E=new L.Engine(N,d,[],Q(10000n),{check:true}),F=new B.Engine(N,d,[],Q(10000n),{check:true});
 let x=E.ask(N,e,ONE),y=F.ask(N,e,ONE);assert(E.stats.partition_splits>0);assert.equal(x.accepted,y.accepted);assert.equal(x.cap,y.cap);assert.equal(x.closed,y.closed);
 if(x.accepted){assert.equal(x.peak,y.peak);assert.equal(x.endpointError,y.endpointError)}cases.push({d,seed,work,left:a,right:b,splits:E.stats.partition_splits,cap:x.cap,closed:x.closed});
}
fs.writeFileSync(process.argv[2],JSON.stringify({searched,cases},null,2));console.log({searched,cases});
