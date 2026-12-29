'use strict';
const S=require('./solver'),G=require('./geometry');
// Incremental rank stops as soon as requested dimension attained.
function capped(M,k){let E=[];for(let r of M){let B=G.append(E,r,r.length);if(B){E=B;if(E.length===k)return k}}return E.length}
// Unit coordinate normals can be eliminated without BigInt matrix operations.
function normals(M,d){let axis=new Set(),rest=[];
 for(let r of M){let j=-1,count=0;for(let i=0;i<d;i++)if(r[i]){j=i;count++;if(count>1)break}if(count===1)axis.add(j);else if(count)rest.push(r)}
 if(axis.size===d||!rest.length)return axis.size;
 let free=Array.from({length:d},(_,i)=>i).filter(i=>!axis.has(i));
 return axis.size+capped(rest.map(r=>free.map(j=>r[j])),free.length)
}
module.exports={capped,normals};
