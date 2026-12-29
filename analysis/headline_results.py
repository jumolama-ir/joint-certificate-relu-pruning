#!/usr/bin/env python3
"""Emit headline empirical numbers as JSON, recomputed from committed data files.
Stdlib only. Used by osaudit run to produce results/headline.json with provenance."""
import json, statistics
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
def load(p): return json.loads((ROOT / p).read_text())
d = load("data/d010_result_20models.json")
rows=[]
for r in d["runs"]:
    ca=r["cert"]["accuracy"]["test"]["accuracy"]*100
    ma=r["magnitude_matched"]["accuracy"]["test"]["accuracy"]*100
    rows.append((ca,ma,ca-ma))
out={
 "d010_models": len(rows),
 "d010_cert_macro_percent": statistics.mean(r[0] for r in rows),
 "d010_magnitude_macro_percent": statistics.mean(r[1] for r in rows),
 "d010_mean_paired_diff_pp": statistics.mean(r[2] for r in rows),
 "d010_median_paired_diff_pp": statistics.median(r[2] for r in rows),
}
for label,f in [("round1","d030_two_rounds/summary_original.json"),("round2","d030_two_rounds/summary.json")]:
    s=load(f)
    out[f"d030_{label}_b_to_t_percent"]=s["B_T"]["wall_reduction"]*100
    out[f"d030_{label}_r_to_t_percent"]=s["R_T"]["wall_reduction"]*100
    out[f"d030_{label}_b_to_r_percent"]=s["B_R"]["wall_reduction"]*100
print(json.dumps(out, indent=2))
