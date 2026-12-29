from pathlib import Path
import subprocess,json,sys
H=Path(__file__).resolve().parent
rows=[]
for p in sorted((H/'results').glob('*-T.json')):
 try:
  proc=subprocess.run([sys.executable,'-c','from audit030 import check_case;import sys,json,time;from pathlib import Path;t=time.monotonic();r=check_case(Path(sys.argv[1]),False);r["wall_s"]=time.monotonic()-t;print(json.dumps(r))',str(p)],cwd=H,timeout=180,capture_output=True,text=True,check=True)
  r=json.loads(proc.stdout);r['status']='ok'
 except subprocess.TimeoutExpired:r={'case':p.name,'status':'timeout','limit_s':180}
 except subprocess.CalledProcessError as e:r={'case':p.name,'status':'error','stderr':e.stderr[-2000:]}
 rows.append(r);(H/'geometry-audit.json').write_text(json.dumps(rows,indent=2));print(r,flush=True)
