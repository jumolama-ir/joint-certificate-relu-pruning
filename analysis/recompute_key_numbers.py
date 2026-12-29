#!/usr/bin/env python3
"""Recompute the paper's key numbers + supplementary tables from result files.

Stdlib only (no numpy/sklearn/Node). Run from the package root:
    python3 analysis/recompute_key_numbers.py
Asserts the headline numbers; prints per-model / per-dataset / rejection tables.
All accuracies are model-equal-weight macro averages unless labelled pooled.
"""
import collections, json, statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
def load(p): return json.loads((ROOT / p).read_text())

# ---------- D-010: 20 models, certificate vs equal-count magnitude ----------
d = load("data/d010_result_20models.json")
rows = []
for r in d["runs"]:
    ca = r["cert"]["accuracy"]["test"]["accuracy"] * 100
    ma = r["magnitude_matched"]["accuracy"]["test"]["accuracy"] * 100
    rows.append(dict(ds=r["dataset"], seed=r["seed"], init=r["nonzero_hidden_initial"],
                     target=r["target"], pruned=r["cert"]["pruned"],
                     quant=r["quant_accuracy"]["test"]["accuracy"] * 100, cert=ca, mag=ma,
                     diff=ca - ma, ntest=len(r["cert"]["accuracy"]["test"]["pred"]),
                     distinct=r["matched_edge_sets_distinct"]))
cert = statistics.mean(r["cert"] for r in rows)
mag = statistics.mean(r["mag"] for r in rows)
diffs = [r["diff"] for r in rows]
print("== D-010 (20 models) ==")
print(f"cert macro {cert:.4f}%  mag macro {mag:.4f}%  mean paired diff {statistics.mean(diffs):+.4f} pp  "
      f"median {statistics.median(diffs):.2f}  range [{min(diffs):.2f}, {max(diffs):.2f}]  "
      f"W/T/L {sum(x>1e-9 for x in diffs)}/{sum(abs(x)<=1e-9 for x in diffs)}/{sum(x<-1e-9 for x in diffs)}")
assert round(cert, 2) == 82.85 and round(mag, 2) == 74.56
assert round(statistics.mean(diffs), 2) == 8.29 and statistics.median(diffs) == 0
print(f"pruned {sum(r['pruned'] for r in rows)}/{sum(r['init'] for r in rows)} initial "
      f"({sum(r['pruned'] for r in rows)/sum(r['init'] for r in rows)*100:.2f}%), "
      f"{sum(r['pruned'] for r in rows)}/{sum(r['target'] for r in rows)} target, "
      f"target met {sum(r['pruned']>=r['target'] for r in rows)}/20; "
      f"pooled (not macro) cert {sum(r['cert']/100*r['ntest'] for r in rows):.0f}/{sum(r['ntest'] for r in rows)} "
      f"vs mag {sum(r['mag']/100*r['ntest'] for r in rows):.0f}/{sum(r['ntest'] for r in rows)}")
print(f"{'dataset':<15}{'seed':>5}{'init':>5}{'tgt':>4}{'pruned':>7}{'quant%':>9}{'cert%':>9}{'mag%':>9}{'diff pp':>9}")
for r in rows:
    print(f"{r['ds']:<15}{r['seed']:>5}{r['init']:>5}{r['target']:>4}{r['pruned']:>7}"
          f"{r['quant']:>9.2f}{r['cert']:>9.2f}{r['mag']:>9.2f}{r['diff']:>+9.2f}")
for ds in sorted({r["ds"] for r in rows}):
    s = [r for r in rows if r["ds"] == ds]
    print(f"  {ds:<15} n={len(s)} cert {statistics.mean(r['cert'] for r in s):.2f}% "
          f"mag {statistics.mean(r['mag'] for r in s):.2f}% mean diff {statistics.mean(r['diff'] for r in s):+.2f} pp "
          f"median {statistics.median([r['diff'] for r in s]):+.2f} pruned {sum(r['pruned'] for r in s)}/{sum(r['target'] for r in s)} target")
cand = collections.Counter(c["reason"] for r in d["runs"] for c in r["cert_candidate_log"])
print(f"candidate examinations {sum(cand.values())}: " +
      ", ".join(f"{k} {v} ({v/sum(cand.values())*100:.1f}%)" for k, v in cand.most_common()))

# ---------- D-011 / D-013 / D-014 rejection composition ----------
d11 = load("data/d011_result.json")
print("\n== D-011 candidate-history reasons (12 models; entries include revisits) ==")
for m in ["T", "D", "R", "M"]:
    c = collections.Counter(s["reason"] for r in d11["runs"] for s in r["methods"][m]["history"])
    print(f"  {m}: total {sum(c.values())}  " + ", ".join(f"{k} {v}" for k, v in c.most_common()))
for name, f in [("D-013", "data/d013_result.json"), ("D-014", "data/d014_result.json")]:
    dd = load(f); methods = dd["methods"]
    print(f"== {name} accepted/selected/rejections (12 models) ==")
    for m, v in methods.items():
        rej = v.get("rejections", {})
        print(f"  {m}: accepted {v['accepted']} selected {v['selected']} rejections {sum(rej.values())} {rej}")

# ---------- Exploratory pressure sweep (different 9-model pilot batch) ----------
p = load("data/pressure_sweep_exploratory.json")
print("\n== Pressure sweep (exploratory, 9 pilot models, fixed 10% budget; NOT D-010) ==")
agg = collections.defaultdict(lambda: [0, 0])
for r in p["runs"]:
    for s in r["sweep"]:
        agg[s["target_fraction"]][0] += s["certificate_count"]
        agg[s["target_fraction"]][1] += s["target"]
for k in ["1/2", "3/4", "1"]:
    a, b = agg[k]
    print(f"  target {k}: certificate achieved {a}/{b} ({a/b*100:.1f}% of target count)")

# ---------- D-030A two rounds ----------
print("\n== D-030A (B/R/T, 4 models x 3 modes per round) ==")
for label, f, exp in [("round1", "d030_two_rounds/summary_original.json", (7.97, 8.06)),
                      ("round2", "d030_two_rounds/summary.json", (5.67, 7.14))]:
    s = load(f)
    bt, rt, br = s["B_T"]["wall_reduction"] * 100, s["R_T"]["wall_reduction"] * 100, s["B_R"]["wall_reduction"] * 100
    print(f"{label}: status {s['status']}  B->T {bt:.2f}% (wins {s['B_T']['wall_wins']}/{s['B_T']['n']})  "
          f"R->T {rt:.2f}% (wins {s['R_T']['wall_wins']}/{s['R_T']['n']})  B->R {br:.2f}%")
    assert (round(bt, 2), round(rt, 2)) == exp
    for case in s["cases"]:
        cells = []
        for mode in ["B", "R", "T"]:
            run = case["runs"][mode]
            cells.append(f"{mode} {run['wall_s']:.3f}s" if run["status"] == "ok" else f"{mode} TIMEOUT({run['limit_s']}s)")
        print(f"  {case['case']:<35} " + "  ".join(cells))
print("\nAll headline assertions passed.")
