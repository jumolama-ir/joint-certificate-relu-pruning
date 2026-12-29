"""D029 independent static exact verifier: Fraction and separate activation traversal.
All accepted paths: exact training gaps at five rational times and full
geometry/error at 1/4, 1/2, 3/4, 1. Independently verifies final graph, function
error, weights and predictions. Finite probes are not a continuous proof.
"""
from pathlib import Path
import sys,json,time,argparse
from collections import defaultdict
from functools import lru_cache
from itertools import combinations
from fractions import Fraction as F
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE/'auditdep'))
import core as B
old_clip=B.clip_one
def axis_rank(H,J,d):
    axes=set();rest=[]
    for i in J:
        r=H[i][:-1];js=[j for j,x in enumerate(r) if x]
        if len(js)==1:axes.add(js[0])
        elif js:rest.append(r)
    free=[j for j in range(d) if j not in axes]
    return len(axes)+B.rank((tuple(r[j] for j in free) for r in rest))
def fast_clip(V,H,r,d):
    if d<5:return old_clip(V,H,r,d)
    if not any(r):return {0:V}
    z={v:B.dot(r,v) for v in V};p=[v for v in V if z[v]>0];n=[v for v in V if z[v]<0];on={v for v in V if not z[v]}
    if not p:return {-1:V}
    if not n:return {1:V}
    # All constraints may be unoriented because only tightness is used; canonicalize.
    H=tuple(sorted(set(B.canonical(h) for h in H if any(h[:-1]))))
    def keys(v):
        tight=[i for i,h in enumerate(H) if B.dot(h,v)==0]
        return combinations(tight,d-1)
    left,right=(p,n) if len(p)<=len(n) else (n,p);lookup=defaultdict(list)
    for v in left:
        for k in keys(v):lookup[k].append(v)
    cross=set();memo={};seen=set()
    for b in right:
        for k in keys(b):
            if k not in lookup:continue
            if k not in memo:memo[k]=axis_rank(H,k,d)==d-1
            if not memo[k]:continue
            for a in lookup[k]:
                if (a,b) in seen:continue
                seen.add((a,b));out=B.point(tuple(z[a]*y-z[b]*x for x,y in zip(a,b)))
                assert B.dot(r,out)==0 and out[-1]>0;cross.add(out)
    P=frozenset(set(p)|on|cross);N=frozenset(set(n)|on|cross)
    assert B.rank(P,d+1)==B.rank(N,d+1)==d+1
    return {1:P,-1:N}
B.clip_one=fast_clip
def parse(L):return tuple(tuple(tuple(map(int,w)) for w in M) for M in L)
def jsparse(z):
 return tuple(tuple(tuple(map(int,w))+(int(b),) for w,b in zip(M['W'],M['b'])) for M in json.loads(z))
def change(L,e,delta,t):
 k,i,j=e['l'],e['i'],e['j'];j=len(L[k][i])-1 if j==-1 else j
 W=L[k];row=list(W[i]);row[j]+=delta*t;return L[:k]+(W[:i]+(tuple(row),)+W[i+1:],)+L[k+1:]
def graph(L,d):
 G=B.graph(B.cells(L[:-1],d),d);conv=lambda x:tuple(int(a>0) for a in x)
 return frozenset(map(conv,G[0])),frozenset(tuple(sorted((conv(x),conv(y)))) for x,y in G[1])
def margin(z,c):return z[c]-max(x for i,x in enumerate(z) if i!=c)
def expand(L):return tuple(tuple(tuple(x*16 for x in w[:-1])+(w[-1]*16**(k+1),) for w in M) for k,M in enumerate(L))
def err_exact(ref,L,d):
 if ref==L:return F(0)
 # Independently evaluate true network values on the union of all common-refinement vertices.
 return B.error_at(ref,L,0,d)
def check_case(p,all_geometry=False):
 r=json.loads(p.read_text());m=json.loads((HERE/'models'/(p.stem.rsplit('-',1)[0]+'.json')).read_text())
 ref=cur=parse(m['L']);d=r['d'];G=graph(ref,d)
 pts=[tuple(v)+(m['input_den'],) for v in m['X']];train=[pts[i] for i in m['splits']['train']];tests=[pts[i] for i in m['splits']['test']]
 target=lambda L:[(B.labels_out((z:=B.predict(L,x))),z) for x in train]
 T=target(ref);budget=F(r['budget'])/16**len(ref);ns=0;points=0;audit=[]
 def check_step(step,L,R,budget,T):
  nonlocal ns,points
  e=step['e'];delta=int(step.get('delta',e.get('delta')));peak=F(step['peak']);en=F(step['endpointError']);geom=[]
  for t in (F(0),F(1,4),F(1,2),F(3,4),F(1)):
   z=change(L,e,delta,t)
   if (all_geometry and t!=0) or (not audit and t in [F(1,2),F(1)]):
    assert graph(z,d)==G,(p.name,e,t,'graph')
    E=err_exact(R,z,d);assert E<=peak<=budget,(p.name,e,t,E,peak,budget)
    if t==1:assert E==en,(p.name,e,E,en)
    ns+=1;geom.append([str(t),str(E)])
   for x,(c,orig) in zip(train,T):
    zz=B.predict(z,x);assert B.labels_out(zz)==c and margin(zz,c)>=margin(orig,c)/2,(p.name,e,t,c)
   points+=len(train)
  audit.append(dict(edge=e,delta=delta,peak=str(peak),geometry=geom,endpoint=str(en)))
  return change(L,e,delta,F(1))
 for w in r['prune']:cur=check_step(w,cur,ref,budget,T)
 ref=expand(ref);cur=expand(cur);T=target(ref);budget=F(r['budget']);best=cur if r['bestStep']==0 else None
 for i,w in enumerate(r['tune'],1):
  cur=check_step(w,cur,ref,budget,T)
  if i==r['bestStep']:best=cur
 assert best==jsparse(r['final']);assert err_exact(ref,best,d)==F(r['endpointError'])
 preds=[B.labels_out(B.predict(best,x)) for x in tests];assert preds==r['test']['pred'];assert graph(best,d)==G
 out=dict(case=p.name,name=m['name'],d=d,seed=m['seed'],accepted=len(audit),geometric_probes=ns,training_point_probes=points,test_n=len(tests),final_graph_error_prediction=True,steps=audit)
 return out

if __name__=='__main__':
 p=Path(sys.argv[1]);t=time.perf_counter();r=check_case(p,True);r['wall_s']=time.perf_counter()-t;print(json.dumps(r))
