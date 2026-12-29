from pathlib import Path
import json,math,statistics as st,csv,hashlib
H=Path(__file__).resolve().parent
for k,v in json.loads((H/'source-sha256.json').read_text()).items():assert hashlib.sha256((H/k).read_bytes()).hexdigest()==v,k
rows=json.loads((H/'results/log.json').read_text());protocol=json.loads((H/'protocol.json').read_text())
d={}
for r in rows: d.setdefault(r['case'],{})[r['mode']]=r
cases=[]
for name,x in d.items():
 a=[json.loads((H/'results'/f'{name}-{m}.json').read_text()) for m,v in x.items() if v['status']=='ok']
 for q in a[1:]:
  for k in protocol['fields']:
   if k in q or k in a[0]:assert a[0][k]==q[k],(name,k)
 for q in a:assert not any(k.startswith('d030t_') for k in q['verifyStats'])
 new={}
 if 'T' in x and x['T']['status']=='ok':
  z=json.loads((H/'results'/f'{name}-T.json').read_text())
  for k in ['d030t_vertex_evals','d030t_edges','d030t_vector_builds','d030t_vector_avoids']:
   new[k]=sum(z[s].get(k,0) for s in ['pruneStats','tuneStats'])
  assert new['d030t_edges']==new['d030t_vector_builds']+new['d030t_vector_avoids']
 cases.append(dict(case=name,runs=x,exact_match=len(a)>=2,trajectory=new))
def compare(b,t):
 p=[x for x in d.values() if all(m in x and x[m]['status']=='ok' for m in [b,t])]
 if not p:return dict(n=0)
 bs=sum(x[b]['wall_s'] for x in p);ts=sum(x[t]['wall_s'] for x in p)
 return dict(n=len(p),baseline_s=bs,new_s=ts,wall_reduction=1-ts/bs,wall_wins=sum(x[t]['wall_s']<x[b]['wall_s'] for x in p),rss_wins=sum(x[t]['rss']<x[b]['rss'] for x in p),rss_reduction=1-math.exp(st.mean(math.log(x[t]['rss']/x[b]['rss']) for x in p)),per_model_geomean_speedup=math.exp(st.mean(math.log(x[b]['wall_s']/x[t]['wall_s']) for x in p)))
S=dict(planned=sum(len(r[2]) for r in protocol['schedule']),recorded=len(rows),status={k:sum(r['status']==k for r in rows) for k in ['ok','timeout','error']},cases=cases,B_R=compare('B','R'),B_T=compare('B','T'),R_T=compare('R','T'))
(H/'summary.json').write_text(json.dumps(S,indent=2))
with (H/'summary.csv').open('w',newline='') as f:
 keys=['case','mode','status','limit_s','wall_s','rss','prune','tune','initial','remaining','test','ref_test','test_n','changed']
 w=csv.DictWriter(f,keys,extrasaction='ignore');w.writeheader();w.writerows(rows)
print(json.dumps({k:v for k,v in S.items() if k!='cases'},indent=2))
