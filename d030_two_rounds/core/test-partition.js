'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),S=require('./solver'),B=require('./branch'),L=require('./local');
const {Q,str}=S;let cases=[],splits=0;
for(let d of [2,3,4])for(let seed=71;seed<100&&cases.length<16;seed++){
 let N=S.mk(d,d===4?[1,2]:[2,2],seed),e={l:0,i:0,j:-1,delta:'8'},E=new L.Engine(N,d,[],Q(10000n),{check:true,splitWork:0,splitMinTemplates:2,splitDepth:2}),base=new B.Engine(N,d,[],Q(10000n),{check:true});
 let a=E.ask(N,e,Q(1n)),s=E.stats.partition_splits||0;if(!s)continue;
 let b=base.ask(N,e,Q(1n));assert.equal(a.accepted,b.accepted);assert.equal(a.cap,b.cap);assert.equal(a.closed,b.closed);
 for(let t of [Q(1n,4n),Q(1n,2n),Q(3n,4n)]){let a=E.ask(N,e,t),b=base.ask(N,e,t);assert.equal(a.accepted,b.accepted);if(a.accepted){assert.equal(a.peak,b.peak);assert.equal(a.endpointError,b.endpointError)}}
 cases.push({d,seed,s,stats:E.stats});splits+=s
}
assert(cases.length>=5,'must exercise split path');fs.writeFileSync(process.argv[2],JSON.stringify({cases,splits},null,2));console.log({cases:cases.length,splits});
