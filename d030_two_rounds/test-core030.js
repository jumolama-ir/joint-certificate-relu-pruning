const assert=require('node:assert/strict'),B=require('./baseline/solver'),C=require('./core/solver')
let state=20261222,n=0;function u(){state=(Math.imul(state,1664525)+1013904223)>>>0;return BigInt(state)}
function v(i){let x=(u()<<96n)+(u()<<64n)+(u()<<32n)+u();if(i%3===0)x=x%19n;if(i%5===0)x=0n;return i%2===0?x:-x}
for(let i=0;i<20000;i++){
 let a=v(i),b=v(i+1),c=v(i+2),d=v(i+3);assert.equal(C.gcd(a,b),B.gcd(a,b));if(b||a)assert.deepEqual(C.Q(a,b),B.Q(a,b));assert.equal(C.cmp([a,b],[c,d]),B.cmp([a,b],[c,d]));n+=2+Number(!!(a||b));
}
for(let d of [-7n,0n,1n,2n,1n<<130n])for(let a of [-5n,0n,1n,9n])for(let b of [-5n,0n,1n,9n]){
 assert.equal(C.cmp([a,d],[b,d]),B.cmp([a,d],[b,d]));n++;
}
assert.throws(()=>C.Q(0n,0n));assert.throws(()=>B.Q(0n,0n));n+=2;
console.log(JSON.stringify({checks:n}))
