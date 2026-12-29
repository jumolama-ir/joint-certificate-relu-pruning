"""D-010 A: fixed-protocol new splits plus external Digits. Exact rational certificates.
Run: python benchmark.py --protocol protocol.json --dataset Iris --seed 211 --out run.json
"""
from fractions import Fraction as F
from itertools import combinations, product
from collections import defaultdict
from math import gcd,lcm
from functools import reduce
import argparse,random,json,time,platform

def primitive(v):
    g=reduce(gcd,v,0)
    return tuple(x//g for x in v) if g else tuple(v)
def point(v):
    v=primitive(v);return tuple(-x for x in v) if v[-1]<0 else v
def row(v):
    v=tuple(F(x) for x in v); q=lcm(*(a.denominator for a in v))
    return primitive(tuple(int(a*q) for a in v))
def canonical(v):
    return tuple(-x for x in v) if next((x for x in v if x),0)<0 else v
def dot(a,v):return sum(x*y for x,y in zip(a,v))
def sg(x):return (x>0)-(x<0)
def rr(v):
    return [F(x,v[-1]) for x in v[:-1]]
def rank(rows,target=None):
    # exact integer elimination, no floating point tolerance.
    bas={}
    for r0 in rows:
        r=tuple(r0)
        for i,b in sorted(bas.items()):
            if r[i]:
                r=primitive(tuple(b[i]*x-r[i]*y for x,y in zip(r,b)))
        i=next((i for i,x in enumerate(r) if x),None)
        if i is None:continue
        bas[i]=primitive(r)
        if target is not None and len(bas)>=target:return len(bas)
    return len(bas)
def bounds(d):
    return tuple(tuple((s if k==i else 0) for k in range(d))+(1,) for i in range(d) for s in (-1,1))
def box(d):return frozenset(v+(1,) for v in product((-1,1),repeat=d))
def solve(rows,d):
    a=[list(r) for r in rows]
    for i in range(d):
        j=next((j for j in range(i,d) if a[j][i]),None)
        if j is None:return None
        a[i],a[j]=a[j],a[i];r=a[i]
        for j in range(i+1,d):
            if not a[j][i]:continue
            b=a[j];a[j]=list(primitive(tuple(r[i]*x-b[i]*y for x,y in zip(b,r))))
    x=[F(0)]*d
    for i in range(d-1,-1,-1):
        x[i]=F(-a[i][-1]-sum(a[i][j]*x[j] for j in range(i+1,d)),a[i][i])
    if any(abs(z)>1 for z in x):return None
    q=lcm(*(z.denominator for z in x));return point(tuple(int(z*q) for z in x)+(q,))
def vertices(A,d):
    lines=sorted(set(canonical(r) for r in A+bounds(d) if any(r[:-1])))
    v=set(box(d))
    for S in combinations(lines,d):
        p=solve(S,d)
        if p is not None:v.add(p)
    return frozenset(v)
def labels(A,v):
    return tuple((0,) if not any(r) else (-1,1) if dot(r,v)==0 else (sg(dot(r,v)),) for r in A)
def enum_cells(A,d):
    C=defaultdict(set)
    for v in vertices(A,d):
        for l in product(*labels(A,v)):C[l].add(v)
    return {l:frozenset(V) for l,V in C.items() if len(V)>=d+1 and rank(V,d+1)==d+1}
def ekey(a,b):return tuple(sorted((a,b)))
def facets(C,d):
    out={}
    for a,b in combinations(C,2):
        v=C[a]&C[b]
        if len(v)>=d and rank(v,d)==d: # two distinct full cells can't share dimension d
            out[ekey(a,b)]=v
    return out
def graph(C,d):return frozenset(C),frozenset(facets(C,d))
def clip_cells(A,d):
    C={():box(d)};H=list(bounds(d))
    for r in A:
        N={}
        if not any(r):
            C={l+(0,):V for l,V in C.items()};continue
        for l,V in C.items():
            z={v:dot(r,v) for v in V};pos=[v for v in V if z[v]>0];neg=[v for v in V if z[v]<0];zero={v for v in V if not z[v]}
            if pos and neg:
                active={v:frozenset(i for i,h in enumerate(H) if not dot(h,v)) for v in V}
                cross=set()
                for a,b in product(pos,neg):
                    k=active[a]&active[b]
                    if len(k)<d-1 or rank((H[i][:-1] for i in k),d-1)!=d-1:continue
                    av,bv=z[a],z[b]
                    v=point(tuple(av*y-bv*x for x,y in zip(a,b)))
                    assert dot(r,v)==0 and v[-1]>0
                    cross.add(v)
                # Existing vertices on the cutting plane may already form the entire cut face.
                P=frozenset(set(pos)|zero|cross);Q=frozenset(set(neg)|zero|cross)
                assert rank(P,d+1)==rank(Q,d+1)==d+1
                N[l+(1,)]=P;N[l+(-1,)]=Q
            elif pos:N[l+(1,)]=V
            elif neg:N[l+(-1,)]=V
            else:raise AssertionError("nonzero affine row vanishes on full-dimensional cell")
        C=N;H.append(r)
    return C

def affine(A,first,w):
    d=len(A[0])-1
    return tuple(sum(w[k]*A[k][j] for k in range(len(A)) if first[k]>0)+(w[-1] if j==d else 0) for j in range(d+1))
def clip_one(V,H,r,d):
    if not any(r):return {0:V}
    z={v:dot(r,v) for v in V};pos=[v for v in V if z[v]>0];neg=[v for v in V if z[v]<0];zero={v for v in V if not z[v]}
    if not pos:return {-1:V}
    if not neg:return {1:V}
    active={v:frozenset(i for i,h in enumerate(H) if not dot(h,v)) for v in V}
    cross=set()
    for a,b in product(pos,neg):
        k=active[a]&active[b]
        if len(k)<d-1 or rank((H[i][:-1] for i in k),d-1)!=d-1:continue
        av,bv=z[a],z[b];v=point(tuple(av*y-bv*x for x,y in zip(a,b)));assert dot(r,v)==0
        cross.add(v)
    P=frozenset(set(pos)|zero|cross);Q=frozenset(set(neg)|zero|cross)
    assert rank(P,d+1)==rank(Q,d+1)==d+1
    return {1:P,-1:Q}



def det(M):
    n=len(M)
    if n==1:return M[0][0]
    if n==2:return M[0][0]*M[1][1]-M[0][1]*M[1][0]
    if n==3:
        a,b,c=M
        return a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0])
    return sum((-1)**j*M[0][j]*det(tuple(tuple(r[k] for k in range(n) if k!=j) for r in M[1:])) for j in range(n))
def pairrow(a,b):
    p=primitive(tuple(a)+tuple(b));p=canonical(p)
    n=len(a);return p[:n],p[n:]
def add_root(a,b,R):
    # linear interpolation from t=0 to t=1
    if a!=b:
        t=F(a,a-b)
        if 0<=t<=1:R.add(t)

def initial(d):
    return tuple(tuple(int(i==j) for j in range(d+1)) for i in range(d))
def linear(w,h,d):
    return tuple(sum(w[i]*h[i][j] for i in range(len(h)))+(w[-1] if j==d else 0) for j in range(d+1))
def masked(rows,s,d):
    return tuple(a if q>0 else (0,)*(d+1) for a,q in zip(rows,s))
def edit(L,k,r,j,t):
    M=L[k];w=list(M[r]);w[j]=w[j]*(1-t)
    return L[:k]+(M[:r]+(tuple(w),)+M[r+1:],)+L[k+1:]
def predict(L,v):
    h=[F(x,v[-1]) for x in v[:-1]]
    for k,W in enumerate(L):
        h=[sum(a*b for a,b in zip(w[:-1],h))+w[-1] for w in W]
        if k<len(L)-1:h=[max(0,z) for z in h]
    return tuple(h)
def cells(L,d,method='clip'):
    # States keep normalized cutting hyperplanes and unnormalized affine activation maps.
    S={(): (box(d),(),initial(d))}
    for W in L:
        N={}
        for lbl,(V,H,Z) in S.items():
            loc=tuple(linear(w,Z,d) for w in W)
            R=tuple(row(z) for z in loc)
            if method=='clip':
                C={():V};HH=bounds(d)+H
                for z in R:
                    Q={}
                    for l,P in C.items():
                        for sign,B in clip_one(P,HH,z,d).items():Q[l+(sign,)]=B
                    C=Q;HH=HH+(z,)
            else:
                Q=defaultdict(set)
                for v in vertices(H+R,d):
                    if any(s*dot(z,v)<0 for s,z in zip(lbl,H)):continue
                    for l in product(*labels(R,v)):Q[l].add(v)
                C={l:frozenset(P) for l,P in Q.items() if len(P)>=d+1 and rank(P,d+1)==d+1}
            for l,P in C.items():N[lbl+l]=(P,H+R,masked(loc,l,d))
        S=N
    return {l:a[0] for l,a in S.items()}
def merge_hidden(L,L1,k):
    # shared unchanged prefix; split at edited hidden layer, then block-diagonal copies.
    H=L[:-1];H1=L1[:-1]
    if k==len(H):return H
    R=list(H[:k]);R.append(H1[k]+H[k])
    for j in range(k+1,len(H)):
        a,b=H1[j],H[j];n=len(a[0])-1;m=len(b[0])-1
        R.append(tuple(w[:-1]+(0,)*m+(w[-1],) for w in a)+tuple((0,)*n+w for w in b))
    return tuple(R)
def templates(L0,L1,d):
    # Rows at t=0 and t=1, under the SAME binary activation template.
    def rec(k,z0,z1,rows):
        if k==len(L0):yield rows;return
        a=tuple(linear(w,z0,d) for w in L0[k]);b=tuple(linear(w,z1,d) for w in L1[k]);p=tuple(zip(a,b));R=rows+p
        if k==len(L0)-1:yield R;return
        def mask_choices(x,y):
            # Safe global-box strict-sign filter; extrema in t occur at its endpoints.
            if not any(x) and not any(y):return (0,)
            if all(v[-1]-sum(abs(a) for a in v[:-1])>0 for v in (x,y)):return (1,)
            if all(v[-1]+sum(abs(a) for a in v[:-1])<0 for v in (x,y)):return (0,)
            return (0,1)
        choices=[mask_choices(x,y) for x,y in p]
        for s in product(*choices):yield from rec(k+1,masked(a,s,d),masked(b,s,d),R)
    yield from rec(0,initial(d),initial(d),())
def arrangement(pairs,d,cache,R,stats):
    pairs=tuple(sorted({pairrow(a,b) for a,b in pairs if any(a) or any(b)}))
    diffs=[tuple(y-x for x,y in zip(a,b)) for a,b in pairs]
    assert rank(diffs,2)<=1,'rank-one structure failed'
    stats['templates']+=1
    if any(sum(x!=0 for x in v)>1 for v in diffs):stats['multicolumn_templates']+=1
    for a,b in pairs:
        for x,y in zip(a,b):add_root(x,y,R)
    for k in (d,d+1):
        for S in combinations(pairs,k):
            if S in cache:R.update(cache[S]);continue
            out=set()
            # Constant minors need no root. Check affine identity at 1/2 for every nonconstant candidate matrix.
            if any(a[:k]!=b[:k] for a,b in S):
                A=tuple(a[:k] for a,b in S);B=tuple(b[:k] for a,b in S)
                p0=det(A);p1=det(B)
                assert det(tuple(tuple(x+y for x,y in zip(a,b)) for a,b in zip(A,B)))==2**(k-1)*(p0+p1)
                stats['minor_affinity_checks']+=1
                add_root(p0,p1,out)
            cache[S]=out;R.update(out)
def roots(L,L1,k,d):
    if k==len(L)-1:return [F(0),F(1)],[F(0),F(1)],{'templates':0,'multicolumn_templates':0,'minor_affinity_checks':0}
    H,H1=L[:-1],L1[:-1];static=tuple((b,b) for b in bounds(d));R=set();U=set();cache={}
    stats={'templates':0,'multicolumn_templates':0,'minor_affinity_checks':0}
    for T in templates(H,H1,d):arrangement(static+T,d,cache,R,stats)
    M0=merge_hidden(L,L,k);M1=merge_hidden(L,L1,k)
    for T in templates(M0,M1,d):arrangement(static+T,d,cache,U,stats)
    assert R<=U
    return sorted(R|{F(0),F(1)}),sorted(U|{F(0),F(1)}),stats
def error_at(L,Lt,k,d,method='clip'):
    C=cells(merge_hidden(L,Lt,k),d,method)
    V=frozenset().union(*C.values())
    return max(max(abs(x-y) for x,y in zip(predict(L,v),predict(Lt,v))) for v in V)
def diff(G,H):return len(G[0]^H[0])+len(G[1]^H[1])

# Trained models on public scikit-learn/UCI datasets
import numpy as np
import sklearn, warnings, hashlib
from sklearn.datasets import load_iris, load_wine, load_breast_cancer, load_digits
from sklearn.decomposition import PCA
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.exceptions import ConvergenceWarning
Q=32
SEEDS=(17,29,43)
DATASETS=(('Iris',load_iris,(2,3)),('Wine',load_wine,(0,6)),('Breast Cancer',load_breast_cancer,(0,7)))
WIDTHS=(3,2);D=2;TARGET=F(1,4);THRESH=F(1,10)
def float_layers(clf):
    return tuple(tuple(tuple(F(float(w)) for w in W[:,r])+(F(float(b[r])),) for r in range(W.shape[1])) for W,b in zip(clf.coefs_,clf.intercepts_))
def quant_layers(L):
    return tuple(tuple(tuple(int(round(x*Q)) for x in w) for w in W) for W in L)
def integer_layers(Z):
    return tuple(tuple(w[:-1]+(w[-1]*Q**k,) for w in W) for k,W in enumerate(Z))
def real_layers(Z):
    return tuple(tuple(tuple(F(x,Q) for x in w) for w in W) for W in Z)
def point_from_float(x):
    v=tuple(F(float(z)) for z in x);l=lcm(*(a.denominator for a in v))
    return tuple(int(z*l) for z in v)+(l,)
def labels_out(y):
    return int(y[0]>0) if len(y)==1 else max(range(len(y)),key=lambda i:y[i])
def score(L,points,y):
    Y=[predict(L,v) for v in points];p=[labels_out(z) for z in Y]
    return sum(int(a==b) for a,b in zip(p,y))/len(y),p,Y
def domain_range(L):
    C=cells(L[:-1],D);V=frozenset().union(*C.values());Y=[predict(L,v) for v in V];n=len(Y[0])
    return (max(max(y[j] for y in Y)-min(y[j] for y in Y) for j in range(n)) or max(F(1)*Q**len(L),max(abs(x) for y in Y for x in y)))
def stat_roots(L,L1,k,common=False):
    H0,H1=(merge_hidden(L,L,k),merge_hidden(L,L1,k)) if common else (L[:-1],L1[:-1])
    static=tuple((b,b) for b in bounds(D));R={F(0),F(1)};cache={}
    S={'templates':0,'multicolumn_templates':0,'minor_affinity_checks':0}
    for v in templates(H0,H1,D):arrangement(static+v,D,cache,R,S)
    return sorted(R),S
def graph_delta(A,B):return len(A[0]^B[0])+len(A[1]^B[1])
def topology(L,L1,k,r,j,G0,G1):
    # Endpoint mismatch itself is a valid rejection; sorted template roots only when endpoints match.
    if G0!=G1:return False,'endpoint graph mismatch',2,0,0
    T,_=stat_roots(L,L1,k);M=sorted(set(T)|{(a+b)/2 for a,b in zip(T,T[1:])})
    n=2
    for t in M[1:-1]:
        g=graph(cells(edit(L,k,r,j,t)[:-1],D),D);n+=1
        if g!=G0:return False,'interior graph mismatch',n,len(T),0
    # Extra representative in each interval for implementation validation, with independent selected reconstruction later.
    check=0
    for a,b in zip(T,T[1:]):
        t=(2*a+b)/3;assert graph(cells(edit(L,k,r,j,t)[:-1],D),D)==G0
        check+=1
    return True,'safe',n,len(T),check
def functional(L,L1,k,r,j,E1):
    U,_=stat_roots(L,L1,k,True)
    H={F(0):F(0),F(1):E1}
    for t in U[1:-1]:H[t]=error_at(L,edit(L,k,r,j,t),k,D)
    E=max(H.values());probes=len(U)
    for a,b in zip(U,U[1:]):
        t=(a+b)/2;v=error_at(L,edit(L,k,r,j,t),k,D);assert v<=max(H[a],H[b]);probes+=1
    peak=next(t for t in U if H[t]==E)
    assert error_at(L,edit(L,k,r,j,peak),k,D,'enum')==E
    return E,len(U),probes,str(peak)
def audit(L,edge,remaining=None,cert=False,G0=None):
    k,r,j=edge;t0=time.perf_counter();L1=edit(L,k,r,j,1)
    if G0 is None:G0=graph(cells(L[:-1],D),D)
    G1=graph(cells(L1[:-1],D),D)
    safe,reason,npgraph,nT,nextra=topology(L,L1,k,r,j,G0,G1)
    A={'edge':list(edge),'graph_safe':safe,'reason':reason,'topology_probes':npgraph,'topology_roots':nT,'extra_graph_checks':nextra,'end_graph_difference':graph_delta(G0,G1)}
    # Only certificate rejection may terminate early. All accepted/magnitude steps compute exact peak.
    if cert and not safe:A['seconds']=time.perf_counter()-t0;return A,L1,None
    E1=error_at(L,L1,k,D);A['endpoint_step_error']=str(E1)
    if cert and E1>remaining:A['reason']='endpoint functional budget';A['seconds']=time.perf_counter()-t0;return A,L1,None
    E,nU,nF,peak=functional(L,L1,k,r,j,E1)
    A.update({'path_step_error':str(E),'function_roots':nU,'function_probes':nF,'peak_at':peak,'independent_function_check':1})
    if cert and E>remaining:A['reason']='full path functional budget';A['seconds']=time.perf_counter()-t0;return A,L1,None
    if cert:
        # Exact independent vertex-set reconstruction at endpoint.
        assert cells(L1[:-1],D)==cells(L1[:-1],D,'enum')
        A['independent_vertex_check']=1
        A['reason']='accepted'
    A['seconds']=time.perf_counter()-t0
    return A,L1,E
def greedy(L,order,budget,target):
    curr=L;used=set();accepted=[];history=[];err=F(0);t0=time.perf_counter()
    G0=graph(cells(L[:-1],D),D)
    while len(accepted)<target:
        found=False
        for edge in order:
            if edge in used:continue
            A,L1,E=audit(curr,edge,budget-err,True,G0)
            A['round']=len(accepted)+1;history.append(A)
            if E is None:continue
            curr=L1;err+=E;accepted.append(A);used.add(edge);found=True;break
        if not found:break
    assert graph(cells(curr[:-1],D),D)==G0 and err<=budget
    return curr,accepted,history,err,time.perf_counter()-t0
def baseline(L,order,target,match):
    curr=L;accepted=[];err=F(0);states={0:(L,[],F(0),0.)};t0=time.perf_counter()
    for edge in order[:target]:
        A,L1,E=audit(curr,edge,cert=False)
        assert E is not None
        curr=L1;err+=E;accepted.append(A)
        states[len(accepted)]=(curr,list(accepted),err,time.perf_counter()-t0)
    return states[match],states[target]
def accuracy_bundle(L,pts,splits,y):
    A={}
    for part,ix in splits.items():
        a,p,Y=score(L,[pts[i] for i in ix],[y[i] for i in ix]);A[part]={'accuracy':a,'pred':p,'correct':sum(p_i==int(y[i]) for p_i,i in zip(p,ix))}
    return A
def result_bundle(L0,L,acts,bound,seconds,pts,splits,y,base,Y0,scale):
    G0=graph(cells(L0[:-1],D),D);G1=graph(cells(L[:-1],D),D)
    # No shared prefix assumed for arbitrary multi-step final model.
    E=error_at(L0,L,0,D);assert E<=bound
    A=accuracy_bundle(L,pts,splits,y)
    test=A['test'];pred0=base['test']['pred']
    changed=sum(a!=b for a,b in zip(test['pred'],pred0))
    # Exact margin-based guaranteed label preservation under cumulative path bound.
    def margin(z):
        if len(z)==1:return abs(z[0])
        w=sorted(z,reverse=True);return w[0]-w[1]
    guaranteed=[bound==0 or margin(z)>bound*(1 if len(z)==1 else 2) for z in Y0]
    assert all(not g or a==b for a,b,g in zip(test['pred'],pred0,guaranteed))
    return {'pruned':len(acts),'steps':acts,'path_bound':str(bound),'endpoint_error':str(E),'scale_fraction':float(E/scale),'path_bound_fraction':float(bound/scale),
            'test_changed_vs_quant':changed,'test_guaranteed_labels':sum(guaranteed),'test_guaranteed_fraction':sum(guaranteed)/len(guaranteed),
            'graph_difference':graph_delta(G0,G1),'whole_path_graph_safe':all(a['graph_safe'] for a in acts),'cells':len(G1[0]),'edges':len(G1[1]),'accuracy':A,'seconds':seconds,'integer_model':L}
def run(name,loader,features,seed,widths=WIDTHS,target_fraction=TARGET,restarts=None):
    data=loader();raw_features=np.asarray(data.data if features is None else data.data[:,features],dtype=np.float64);y=np.asarray(data.target)
    ids=np.arange(len(y));tr,other=train_test_split(ids,test_size=.4,stratify=y,random_state=seed)
    va,te=train_test_split(other,test_size=.5,stratify=y[other],random_state=seed)
    splits={'train':tr.tolist(),'validation':va.tolist(),'test':te.tolist()}
    pca_info=None
    if features is None:
        pca=PCA(n_components=2,svd_solver='full').fit(raw_features[tr]);X0=pca.transform(raw_features);pca_info={'mean':pca.mean_.tolist(),'components':pca.components_.tolist(),'explained_variance_ratio':pca.explained_variance_ratio_.tolist()}
        feature_names=['PC1','PC2']
    else:X0=raw_features;feature_names=[data.feature_names[i] for i in features]
    lo=X0[tr].min(axis=0);hi=X0[tr].max(axis=0);assert np.all(hi>lo)
    U=2*(X0-lo)/(hi-lo)-1;X=np.clip(U,-1,1);pts=[point_from_float(v) for v in X]
    clip={p:int(np.any((U[ix]<-1)|(U[ix]>1),axis=1).sum()) for p,ix in splits.items()}
    ts=time.perf_counter();fits=[];fitlog=[]
    for init in (restarts or (seed,)):
        clf=MLPClassifier(hidden_layer_sizes=widths,activation='relu',solver='lbfgs',alpha=.01,max_iter=1000,tol=1e-6,random_state=init)
        with warnings.catch_warnings(record=True) as ws:
            warnings.simplefilter('always',ConvergenceWarning);clf.fit(X[tr],y[tr])
        va_acc=float(clf.score(X[va],y[va]))
        fitlog.append({'init':init,'validation_accuracy':va_acc,'train_loss':float(clf.loss_),'warnings':[str(w.message) for w in ws]})
        fits.append((va_acc,-float(clf.loss_),-init,clf,ws))
    chosen=max(fits,key=lambda x:x[:3]);clf=chosen[3];ws=chosen[4]
    train_time=time.perf_counter()-ts
    Lfloat=float_layers(clf);Z=quant_layers(Lfloat);L=integer_layers(Z);Lq=real_layers(Z);factor=Q**len(L)
    # Positive homogeneous integer transformation checked against exact rational quantized model.
    for v in pts:assert tuple(z/factor for z in predict(L,v))==predict(Lq,v)
    raw=accuracy_bundle(Lfloat,pts,splits,y);qacc=accuracy_bundle(L,pts,splits,y)
    float_runtime_disagreements={p:sum(int(a!=b) for a,b in zip(clf.predict(X[ix]),raw[p]['pred'])) for p,ix in splits.items()}
    E_quant=error_at(Lfloat,Lq,0,D)
    scale=domain_range(L);budget=THRESH*scale
    order=sorted([(k,r,j) for k,W in enumerate(L[:-1]) for r,w in enumerate(W) for j,a in enumerate(w[:-1]) if a],key=lambda e:(abs(L[e[0]][e[1]][e[2]]),e))
    target=min(len(order),max(1,int(target_fraction*len(order)))) if order else 0
    # No label/test/validation scores used for ranking or acceptance.
    print(name,seed,'trained',round(raw['test']['accuracy'],3),'quant',round(qacc['test']['accuracy'],3),'nonzeros',len(order),'target',target,flush=True)
    Lc,acts,hist,bc,sec=greedy(L,order,budget,target)
    P,F1=baseline(L,order,target,len(acts))
    Y0=[predict(L,pts[i]) for i in splits['test']]
    cert=result_bundle(L,Lc,acts,bc,sec,pts,splits,y,qacc,Y0,scale)
    mag=result_bundle(L,*P,pts,splits,y,qacc,Y0,scale)
    mag_target=result_bundle(L,*F1,pts,splits,y,qacc,Y0,scale)
    # Convert scaled logits to original quantized logits. The exact rational strings remain available for audit.
    for z in (cert,mag,mag_target):
        z['E_endpoint_logits']=float(F(z['endpoint_error'])/factor)
        z['bound_logits']=float(F(z['path_bound'])/factor)
    print(name,seed,'cert',cert['pruned'],'matched mag',mag['pruned'],'acc',round(cert['accuracy']['test']['accuracy'],3),round(mag['accuracy']['test']['accuracy'],3),'target mag',round(mag_target['accuracy']['test']['accuracy'],3),'audit sec',round(sec,2),flush=True)
    return {'dataset':name,'seed':seed,'features':feature_names,'pca':pca_info,'float_runtime_disagreements':float_runtime_disagreements,'n':len(y),'splits':splits,'split_sizes':{p:len(ix) for p,ix in splits.items()},
      'clip_counts':clip,'train_min':lo.tolist(),'train_max':hi.tolist(),'dataset_sha256':hashlib.sha256(raw_features.tobytes()+y.astype(np.int64).tobytes()).hexdigest(),
      'classes':data.target_names.tolist(),'widths':list(widths),'target_fraction':str(target_fraction),'fit_selection':fitlog,'chosen_init':-chosen[2],'float_model':[[[str(x) for x in w] for w in W] for W in Lfloat],'quant_model_int':Z,'scaled_model':L,'logit_scale_factor':factor,
      'nonzero_hidden_initial':len(order),'nonzero_total_initial':sum(a!=0 for W in L for w in W for a in w[:-1]),'target':target,'weight_order':order,
      'range_scale':str(scale),'budget':str(budget),'float_to_quant_domain_error_exact':str(E_quant),'float_to_quant_domain_error':float(E_quant),
      'float_to_quant_graph_difference':graph_delta(graph(cells(Lfloat[:-1],D),D),graph(cells(L[:-1],D),D)),
      'float_accuracy':raw,'quant_accuracy':qacc,'train_seconds':train_time,'train_iterations':clf.n_iter_,'train_loss':float(clf.loss_),'convergence_warnings':[str(w.message) for w in ws],
      'cert':cert,'magnitude_matched':mag,'magnitude_target':mag_target,'cert_candidate_log':hist}

def main():
    import sys
    from pathlib import Path
    p=argparse.ArgumentParser()
    p.add_argument("--protocol",required=True)
    p.add_argument("--dataset",required=True,choices=["Iris","Wine","Breast Cancer","Digits"])
    p.add_argument("--seed",required=True,type=int)
    p.add_argument("--out",required=True)
    args=p.parse_args()
    protocol_bytes=Path(args.protocol).read_bytes()
    protocol=json.loads(protocol_bytes)
    assert args.seed in protocol["seeds"]
    data={name:(loader,features) for name,loader,features in DATASETS}
    data["Digits"]=(load_digits,None)
    loader,features=data[args.dataset]
    result=run(args.dataset,loader,features,args.seed,widths=(4,3),target_fraction=F(1,2),restarts=tuple(protocol["initializations"]))
    result["protocol_sha256"]=hashlib.sha256(protocol_bytes).hexdigest()
    result["versions"]={"Python":platform.python_version(),"NumPy":np.__version__,"sklearn":sklearn.__version__}
    Path(args.out).write_text(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
