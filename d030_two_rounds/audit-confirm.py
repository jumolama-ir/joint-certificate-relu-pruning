from pathlib import Path
import json,subprocess,sys,time
from fractions import Fraction as F
from audit030 import B,parse,expand,change,jsparse,margin
H=Path(__file__).resolve().parent
rows=json.loads((H/'results/log.json').read_text()); out=[]
for z in rows:
 if z['status']!='ok' or z['mode']!='T':continue
 p=H/'results'/f"{z['case']}-T.json"
 r=json.loads(p.read_text());m=json.loads((H/'models'/f"{z['case']}.json").read_text())
 ref=cur=parse(m['L']);pts=[tuple(v)+(m['input_den'],) for v in m['X']]
 tr=[pts[i] for i in m['splits']['train']];te=[pts[i] for i in m['splits']['test']]
 points=0
 def check_step(w,cur,ref):
  global points
  e=w['e'];delta=int(w.get('delta',e.get('delta')))
  targets=[(B.labels_out(t:=B.predict(ref,x)),t) for x in tr]
  for t in [F(0),F(1,4),F(1,2),F(3,4),F(1)]:
   z=change(cur,e,delta,t)
   for x,(c,orig) in zip(tr,targets):
    pred=B.predict(z,x);assert B.labels_out(pred)==c and margin(pred,c)>=margin(orig,c)/2
   points+=len(tr)
  return change(cur,e,delta,F(1))
 for w in r['prune']:cur=check_step(w,cur,ref)
 cur=expand(cur);ref=expand(ref);best=cur if r['bestStep']==0 else None
 for i,w in enumerate(r['tune'],1):
  cur=check_step(w,cur,ref)
  if i==r['bestStep']:best=cur
 assert best==jsparse(r['final'])
 assert [B.labels_out(B.predict(best,x)) for x in te]==r['test']['pred']
 out.append(dict(case=z['case'],accepted=len(r['prune'])+len(r['tune']),point_checks=points,test_n=len(te),passed=True))
 (H/'margin-confirm.json').write_text(json.dumps(out,indent=2)); print(out[-1],flush=True)
