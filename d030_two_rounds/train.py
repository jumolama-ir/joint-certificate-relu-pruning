"""D029 prospective independent models. Fixed seeds, shapes/features; initializations selected using train/validation only."""
from pathlib import Path
import json,numpy as np,sklearn,warnings
from sklearn.datasets import load_wine,load_breast_cancer
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.exceptions import ConvergenceWarning
H=Path(__file__).resolve().parent
specs=[('BreastCancer',9,1181,(2,2)),('Wine',10,1187,(2,1)),('Wine',11,1193,(2,1)),('BreastCancer',12,1201,(2,1))]
initials=[17,43,71,89,113,139,151,173]
for name,d,seed,widths in specs:
 X,y=(load_wine if name=='Wine' else load_breast_cancer)(return_X_y=True)
 features=([0,6,9,12,10,1,4,2,3,5,7,8] if name=='Wine' else [0,1,4,6,8,20,22,23,2,5,7,9])[:d];U=X[:,features]
 tr,hold=train_test_split(np.arange(len(y)),test_size=.4,stratify=y,random_state=seed)
 va,te=train_test_split(hold,test_size=.5,stratify=y[hold],random_state=seed)
 lo=U[tr].min(0);hi=U[tr].max(0);Xq=np.rint(64*np.clip(2*(U-lo)/np.where(hi>lo,hi-lo,1)-1,-1,1)).astype(int);Xn=Xq/64
 candidates=[]
 for init in initials:
  clf=MLPClassifier(hidden_layer_sizes=widths,solver='lbfgs',alpha=.003,max_iter=1200,tol=1e-6,random_state=init)
  with warnings.catch_warnings(record=True) as ww:
   warnings.simplefilter('always',ConvergenceWarning);clf.fit(Xn[tr],y[tr])
  W=[np.rint(w*32).astype('int64') for w in clf.coefs_];b=[np.rint(z*32).astype('int64') for z in clf.intercepts_]
  if W[-1].shape[1]==1:
   W[-1]=np.column_stack([np.zeros(W[-1].shape[0],dtype='int64'),W[-1][:,0]]);b[-1]=np.array([0,b[-1][0]],dtype='int64')
  L=[[[str(int(w)) for w in M[:,i]]+[str(int(z)*32**k)] for i,z in enumerate(b[k])] for k,M in enumerate(W)]
  def forward(ids):
   a=Xn[ids];active=[];sw=[]
   for k,(M,z) in enumerate(zip(W,b)):
    a=a@(M/32)+z/32
    if k<len(W)-1:
     active.append(np.any(a>0,axis=0).tolist());sw.append((np.any(a>0,axis=0)&np.any(a<0,axis=0)).tolist());a=np.maximum(a,0)
   return a,active,sw
  _,active,sw=forward(tr);a,_,_=forward(va);p=a-a.max(axis=1,keepdims=True);p-=np.log(np.exp(p).sum(axis=1,keepdims=True))
  acc=float(np.mean(a.argmax(1)==y[va]));loss=float(-np.mean(p[np.arange(len(va)),y[va]]))
  candidates.append(dict(init=init,accuracy=acc,loss=loss,L=L,train_active=active,train_switching=sw,dead=sum(not a for layer in active for a in layer),warnings=[str(w.message) for w in ww]))
 best=min(candidates,key=lambda r:(r['dead'],-r['accuracy'],r['loss'],r['init']))
 m=dict(name=name,d=d,seed=seed,initialization=best['init'],features={'type':'columns','indices':features},bounds=[lo.tolist(),hi.tolist()],splits=dict(train=tr.tolist(),validation=va.tolist(),test=te.tolist()),X=Xq.tolist(),y=y.tolist(),L=best['L'],input_den=64,weight_den=32,sklearn=sklearn.__version__,selection=[{k:v for k,v in r.items() if k!='L'} for r in candidates],selection_rule='min train dead; max quantized validation accuracy; min validation loss; min init',cohort='independent')
 p=H/'models'/f'new-{name}_{d}d_{seed}_{"x".join(map(str,widths))}.json';p.write_text(json.dumps(m,indent=2));print(p.name,'init',best['init'],'val',best['accuracy'],'train_dead',best['dead'],flush=True)
