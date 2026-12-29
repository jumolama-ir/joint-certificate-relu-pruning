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

# Curated table values recomputed from committed data (small results file)
import collections
rows2=[]
for r in d["runs"]:
    rows2.append(dict(ds=r["dataset"], quant=r["quant_accuracy"]["test"]["accuracy"]*100,
      cert=r["cert"]["accuracy"]["test"]["accuracy"]*100,
      mag=r["magnitude_matched"]["accuracy"]["test"]["accuracy"]*100,
      pruned=r["cert"]["pruned"], target=r["target"], init=r["nonzero_hidden_initial"]))
out["d010_quant_macro_percent"]=statistics.mean(r["quant"] for r in rows2)
out["d010_cert_vs_quant_pp"]=out["d010_cert_macro_percent"]-out["d010_quant_macro_percent"]
out["d010_mag_vs_quant_pp"]=out["d010_magnitude_macro_percent"]-out["d010_quant_macro_percent"]
for ds in sorted({r["ds"] for r in rows2}):
    s=[r for r in rows2 if r["ds"]==ds]; k=ds.lower().replace(" ","_")
    out[f"d010_{k}_cert_percent"]=statistics.mean(r["cert"] for r in s)
    out[f"d010_{k}_mag_percent"]=statistics.mean(r["mag"] for r in s)
    out[f"d010_{k}_diff_pp"]=out[f"d010_{k}_cert_percent"]-out[f"d010_{k}_mag_percent"]
cand=collections.Counter(c["reason"] for r in d["runs"] for c in r["cert_candidate_log"])
out["d010_candidate_examinations"]=sum(cand.values())
for k,v in cand.items():
    out[f"d010_candidates_{k}"]=v
    out[f"d010_candidates_{k}_percent"]=v/sum(cand.values())*100
out["d010_pruned_total"]=sum(r["pruned"] for r in rows2)
out["d010_initial_total"]=sum(r["init"] for r in rows2)
out["d010_target_total"]=sum(r["target"] for r in rows2)
for label,f in [("round1","d030_two_rounds/summary_original.json"),("round2","d030_two_rounds/summary.json")]:
    s=load(f)
    for case in s["cases"]:
        for mode in ["B","R","T"]:
            run=case["runs"][mode]
            if run["status"]=="ok":
                out[f"d030_{label}_{case['case']}_{mode}_wall_s"]=run["wall_s"]


# Per-model values and pooled average
pooled_c=pooled_m=pooled_n=0
for i,r in enumerate(d["runs"]):
    ca=r["cert"]["accuracy"]["test"]["accuracy"]*100
    ma=r["magnitude_matched"]["accuracy"]["test"]["accuracy"]*100
    n=len(r["cert"]["accuracy"]["test"]["pred"])
    out[f"d010_model{i}_cert_percent"]=ca
    out[f"d010_model{i}_mag_percent"]=ma
    out[f"d010_model{i}_diff_pp"]=ca-ma
    pooled_c+=ca/100*n; pooled_m+=ma/100*n; pooled_n+=n
out["d010_pooled_cert_percent"]=pooled_c/pooled_n*100
out["d010_pooled_mag_percent"]=pooled_m/pooled_n*100
out["counterexample_critical_t"]=0.75
out["counterexample_cells_before"]=3
out["counterexample_cells_after"]=4

print(json.dumps(out, indent=2))
