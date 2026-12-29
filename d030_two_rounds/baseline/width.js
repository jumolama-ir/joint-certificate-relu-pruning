'use strict';
const S=require('./solver'),G=require('./geometry'),C=require('./fastclip'),fs=require('fs'),assert=require('node:assert/strict');
const O={};
for(let f of process.argv.slice(2)){let m=JSON.parse(fs.readFileSync(f)),L=m.L,N=L.map(W=>({W:W.map(w=>w.slice(0,-1).map(BigInt)),b:W.map(w=>BigInt(w.at(-1)))})),d=m.d,cs=G.staticCells(N,d,null,S.Q(0n),{},C.clip);
 let i=0,active=[],switching=[];for(let l of N.slice(0,-1)){let a=[],b=[];for(let k=0;k<l.W.length;k++,i++){let on=cs.some(c=>c.m.bits[i]===1),off=cs.some(c=>c.m.bits[i]===0);a.push(on);b.push(on&&off)}active.push(a);switching.push(b)}
 let cols=Array.from({length:d},(_,j)=>N[0].W.some(w=>w[j]!==0n));O[f.split('/').at(-1)]={widths:N.slice(0,-1).map(L=>L.W.length),boxEverActive:active,boxSwitching:switching,activeWidth:active.map(l=>l.filter(Boolean).length),switchingWidth:switching.map(l=>l.filter(Boolean).length),masks:cs.length,nnzInput:cols.filter(Boolean).length};
}
console.log(JSON.stringify(O,null,2))
