from pathlib import Path
import json,subprocess,time,os,hashlib
H=Path(__file__).resolve().parent; O=H/'results';O.mkdir(exist_ok=True)
fields=['prune','pruneLog','tune','tuneLog','bestStep','test','refTest','final','budget','pathPeak','endpointError','pruneNNZ','exploredPeak','trace','endpointError','rankEvals','tuneChecks','tuneSkips']
# Freeze prospective schedule BEFORE timing: all 4 new independent model seeds, all modes;
# 3 conditions, serial, counterbalanced orders. Each case receives identical timeout.
schedule=[('9d_1181',75,['B','R','T']),('10d_1187',120,['T','B','R']),('11d_1193',180,['R','T','B']),('12d_1201',180,['B','T','R'])]
(H/'protocol.json').write_text(json.dumps(dict(schedule=schedule,max_prune=1,max_tune=1,fields=fields,normalization='same model all versions',planned='2026-12-28 before first timing'),indent=2))
paths=sum([list((H/d).glob('*.js')) for d in ('baseline','core','traj','models')],[])+list((H/'models').glob('*.json'))+[H/'policy.json',H/'run-confirm.py',H/'protocol.json',H/'train.py']
sha={str(p.relative_to(H)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};(H/'source-sha256.json').write_text(json.dumps(sha,indent=2))
rows=[]
def run(p,m,limit):
 t=time.monotonic();f=O/f'{p.stem}-{m}.json';cp=O/f'{p.stem}-{m}.checkpoint.json';r=dict(case=p.stem,mode=m,limit_s=limit)
 try:
  e={**os.environ,'D026_MODE':'TSC','D027_MODE':'B','D028_MODE':'B','D029_MODE':'C','D026_MAX_PRUNE':'1','D030_CORE':'1','D030_TRAJ':'1','D025_CHECKPOINT':str(cp)}
  script=H/({'B':'baseline','R':'core','T':'traj'}[m])/'workflow.js'
  subprocess.run(['node',str(script),str(p),str(f),'local','1',str(H/'policy.json')],timeout=limit,capture_output=True,check=True,env=e)
  a=json.loads(f.read_text());r.update(status='ok',ms=a['totalMs']+a['verifyMs'],prune_ms=a['pruneMs'],tune_ms=a['tuneMs'],verify_ms=a['verifyMs'],rss=a['peakRSSBytes'],prune=len(a['prune']),tune=len(a['tune']),initial=a['initial'],remaining=a['pruneNNZ'],test=a['test']['correct'],ref_test=a['refTest']['correct'],test_n=len(a['test']['pred']),changed=sum(x!=y for x,y in zip(a['test']['pred'],a['refTest']['pred'])))
  # final verification must use original geometric flow, not new trajectory module
  assert not any(k.startswith('d030t_') for k in a['verifyStats'])
 except subprocess.TimeoutExpired:r.update(status='timeout',checkpoint=cp.exists())
 except subprocess.CalledProcessError as e:r.update(status='error',error=e.stderr.decode()[-2000:])
 r['wall_s']=time.monotonic()-t;rows.append(r);(O/'log.json').write_text(json.dumps(rows,indent=2));print(r,flush=True)
 return json.loads(f.read_text()) if r['status']=='ok' else None
for pattern,limit,order in schedule:
 p=next((H/'models').glob('*'+pattern+'*')); v=[]
 for m in order: 
  z=run(p,m,limit)
  if z: 
   for a in v:
    for k in fields:
     if k in a or k in z: assert a[k]==z[k],(p.stem,m,k)
   v.append(z)
 print('paired',p.stem,len(v),'of',len(order),flush=True)
for k,v in sha.items():assert hashlib.sha256((H/k).read_bytes()).hexdigest()==v
