'use strict';
// Exact cofactor reduction by eliminating selected fixed box-face coordinates.
const S=require('./solver');
function parity(a){let s=1n;for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(a[i]>a[j])s=-s;return s}
function cofactor(rows,d){
 const ix=[],jxs=[],sg=[],coef=[],other=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i][0],p=rows[i][1],j=r.slice(0,d).map((v,k)=>v?k:-1).filter(k=>k>=0);
  if(j.length===1&&r.every((x,k)=>x===p[k])&&(r[j[0]]===1n||r[j[0]]===-1n)&&(r[d]===1n||r[d]===-1n)&&!jxs.includes(j[0])){
   ix.push(i);jxs.push(j[0]);sg.push(-r[d]/r[j[0]]);coef.push(r[j[0]]);
  }else other.push(i)
 }
 const free=Array.from({length:d},(_,i)=>i).filter(j=>!jxs.includes(j)),k=free.length;
 const flip=(ix.length%2?-1n:1n)*parity(ix.concat(other))*parity(jxs.concat(free))*coef.reduce((a,b)=>a*b,1n);
 function at(end){
  const R=other.map(i=>{let r=rows[i][end];return free.map(j=>r[j]).concat(r[d]+jxs.reduce((n,j,l)=>n+r[j]*sg[l],0n))});
  let q=k?Array.from({length:k+1},(_,j)=>(j%2?-1n:1n)*S.det(R.map(r=>r.filter((_,i)=>i!==j)))):[1n];
  let p=Array(d+1);for(let i=0;i<free.length;i++)p[free[i]]=q[i]*flip;for(let i=0;i<jxs.length;i++)p[jxs[i]]=q[k]*sg[i]*flip;p[d]=q[k]*flip;return p
 }
 return {p0:at(0),p1:rows.every(p=>p[0].every((x,i)=>x===p[1][i]))?at(0):at(1),reduced:k}
}
module.exports={cofactor}
