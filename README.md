# Exact Joint Certification of ReLU Networks Along Single-Parameter Pruning and Update Paths

Open-science repository for the paper by Wei-Li Liu (劉維立).
Preprint (bilingual, v7, 55 pages): Zenodo DOI [10.5281/zenodo.25735987](https://doi.org/10.5281/zenodo.25735987), CC BY 4.0.
Paper sources: `paper/main.tex`, `paper/fig1.png`, `paper/Liu_Joint_Certificate_Bilingual_v7.pdf`.
Explainer comic (Chinese + English, 21 pages): [`comic/`](comic/README.md) — 《AI神經網路修剪術》/ *The Art of Pruning AI Neural Networks*.

## Paper numbers -> evidence (traceability map)

| Paper claim | Value | Evidence in this repo | Recompute |
|---|---|---|---|
| Analytical counterexample | cells 3 (P3) -> 4 (C4), critical t=0.75 | `counterexample/verify_counterexample.py` | `python3 counterexample/verify_counterexample.py` |
| Appendix A.9 midway flip | peak difference approx. 1.96% | `counterexample/verify_midway_flip.py` | `python3 counterexample/verify_midway_flip.py` |
| D-010 paired comparison | 20 models; certificate 82.85% vs magnitude 74.56%; mean paired diff +8.29 pp, median 0 | `data/d010_result_20models.json`, `results/headline.json` | `python3 analysis/recompute_key_numbers.py` |
| D-011/D-013/D-014 tables | rejection/acceptance counts | `data/d011_result.json`, `data/d013_result.json`, `data/d014_result.json`, paired CSVs | `python3 analysis/recompute_key_numbers.py` |
| D-030A timing round 1 | B->T 7.97%, R->T 8.06% | `d030_two_rounds/summary_original.json`, `results_original_2026-12-28/` | `python3 analysis/recompute_key_numbers.py` |
| D-030A timing round 2 | B->T 5.67%, R->T 7.14% | `d030_two_rounds/summary.json`, `results/` | `python3 analysis/recompute_key_numbers.py` |
| Full reruns | D-010..D-014, D-030A | `packages/` (original complete packages), `d030_two_rounds/` code + frozen models | see "Full reruns" below |

All comparisons are descriptive/exploratory; no significance claim.
`osaudit.toml` at the root declares the paper, results and instruments for
the osaudit open-science audit; `results/headline.json` is produced by
`osaudit run` from `analysis/headline_results.py` over the committed data.

---

# Reproducibility Package — Joint Certificate for Single-Weight Zeroing Paths
# 重現包 — 單一權重歸零路徑的聯合證書

Author / 作者：劉維立 (Liu Wei-Li). Package assembled 2026-12-28.
This package reproduces the paper's three headline experimental claims.
本包重現論文三項主要實驗主張：解析反例、D-010 配對剪枝、D-030A 兩輪計時。

## Contents / 內容

| Path | What / 說明 |
|---|---|
| `counterexample/verify_counterexample.py` | Exact rational check of the analytical counterexample (stdlib only) / 解析反例精確有理數驗證（僅標準函式庫） |
| `counterexample/verify_midway_flip.py` | Exact rational check of the Appendix A.9 midway-flip counterexample: $h=\mathrm{ReLU}(wx_1)$, $s=\mathrm{ReLU}(x_2+2)$, $z=4h-8\mathrm{ReLU}(h-2)+200s-407$, $w:3\to5$; logit $-1,+1,-1$ at $(1/2,0)$, peak difference $8/408\approx1.96\%$ (stdlib only) / 附錄 A.9 中途翻轉反例精確驗證（僅標準函式庫） |
| `analysis/recompute_key_numbers.py` | Recompute headline + supplementary tables from result files (stdlib only) / 由結果檔重算關鍵數字與補充表（僅標準函式庫） |
| `data/` | Original result JSON/CSV for D-010/D-011/D-013/D-014 + exploratory pressure sweep / 原始結果檔 |
| `packages/` | Byte-identical original complete packages D-010…D-014 and D-030A round 1 (code + protocol + runs) / 原始完整套件（未改動複本） |
| `d030_two_rounds/` | D-030A code, frozen models, round-1 results (`results_original_2026-12-28/`, `summary_original.json`) and round-2 rerun (`results/`, `summary.json`, `run-confirm-rerun.log`) / D-030A 兩輪程式、凍結模型與結果 |
| `audit/` | 2026-12-28 audit reports (D-031A summary, reproducibility audit, D-030A rerun report) / 審核報告 |
| `MANIFEST_SOURCES.md`, `SHA256SUMS` | Source mapping and hashes / 來源對照與雜湊 |

Not included / 未含：the other 23 historical packages (D-012A pilot, D-015A…D-029A,
D-030A historical supplements) and manuscript/figure files — they are not needed
for the headline numbers; the audit in `audit/audit_repro.md` inventories all 29
packages (23 reproducible, 6 partial, 2,398 recorded hashes all matching).
其餘 23 個歷史套件與稿件圖檔未含（關鍵數字不需要）；29 套件盤點見審核報告。

## Quick check (no dependencies) / 快速驗證（免安裝）

Requires only Python ≥3.9 (standard library). 只需 Python ≥3.9 標準函式庫。

```bash
python3 counterexample/verify_counterexample.py
python3 counterexample/verify_midway_flip.py
python3 analysis/recompute_key_numbers.py
```

Expected output (abridged) / 預期輸出（節錄）：

```
t=0 (0.0): intersection=(8/5, -7/5) cells=3 ... adjacency_edges=2
t=3/4 (0.75): intersection=(1, -4/5) cells=3 ...
t=1 (1.0): intersection=(9/10, -7/10) cells=4 ... adjacency_edges=4
OK: 3 cells/P3 at t=0, critical t=3/4=0.75 at (1,-4/5), 4 cells/C4 at t=1.
...
cert macro 82.8472%  mag macro 74.5614%  mean paired diff +8.2858 pp  median 0.00
...
round1: ... B->T 7.97% ... R->T 8.06% ... B->R -0.10%
round2: ... B->T 5.67% ... R->T 7.14% ... B->R -1.58%
All headline assertions passed.
```

Both scripts were run successfully on Python 3.12.3 / Node v24.22.1 when this
package was assembled (2026-12-28). 組包時已於 Python 3.12.3 實跑通過。

## Full reruns / 完整重跑

### D-010…D-014 (Python + scikit-learn)
Original environment: Python 3.12.16, numpy 2.3.5, scipy 1.17.0,
scikit-learn 1.8.0 (see each package's `requirements.txt`). Datasets are
scikit-learn built-ins (Iris/Wine/Breast Cancer/Digits); no download needed.
原始環境如上；資料集為 sklearn 內建，不需下載。Single-thread BLAS recommended
(`OMP_NUM_THREADS=OPENBLAS_NUM_THREADS=MKL_NUM_THREADS=1`).

```bash
unzip packages/D010_complete_package.zip -d d010 && cd d010
pip install -r requirements.txt
python benchmark.py --protocol protocol.json --dataset Digits --seed 227 --out check.json  # single model
# batch: move runs/*.json aside first (schedule.py skips existing), then:
python schedule.py && python analyze.py
```

D-011…D-014 follow the same pattern; each package's own README gives exact
commands (D-011 `verify.py` also checks an analytical counterexample;
D-013 `verify.py` an exact three-condition counterexample).
D-011～D-014 依各套件 README 指令；D-011/D-013 的 `verify.py` 另含解析反例驗證。
Retraining under different library/BLAS versions may change the float model
before quantization; exact rational certificate checks on a given quantized
model are version-independent. 換版本重訓可能改變量化前浮點模型；給定量化模型後
的精確有理數證書檢查與版本無關。

### D-030A (Node + Python)
Original round-1 environment: Node v24.24.0, Python 3.12.16, numpy 2.3.5,
scikit-learn 1.8.0, x86_64 (`d030_two_rounds/environment.txt`).
Round 2 ran on Node v24.22.1 / Python 3.12.3 **without scikit-learn**,
reusing the frozen `models/` (retraining not needed).
第一輪環境如上；第二輪 Node v24.22.1／Python 3.12.3、未裝 sklearn、使用凍結模型。

```bash
cd d030_two_rounds
sha256sum -c SHA256SUMS          # round-1 file integrity
D030_CORE=1 node test-core030.js # expect {"checks":59931}
D030_CORE=1 node test-traj.js    # expect instances 19, trajectoryChecks 10030
# Full timing rerun (overwrites results/ — back up first; serial, no parallel CPU load;
# per-run caps 75/120/180/180 s, total up to ~20 min if all time out):
python3 run-confirm.py && python3 summarize.py
python3 audit-confirm.py         # independent Fraction margin check — REQUIRES scikit-learn
```

`audit-confirm.py` imports `auditdep/core.py`, which imports scikit-learn;
without it the script fails with `ModuleNotFoundError` (this is exactly what
happened in round 2, so round 2 has no independent margin re-check;
`margin-confirm.json` remains the round-1 output). `run-confirm.py` itself
does not need scikit-learn. Optional retraining (`train.py`) does.
`audit-confirm.py` 需要 sklearn，缺裝即失敗（第二輪正是如此，無獨立間隔覆核）；
`run-confirm.py` 本身不需要；選擇性重訓 `train.py` 需要。

## Known limitations / 已知限制

1. **12-dimensional timeouts / 12 維逾時**：B/R timed out at 180 s in both
   rounds; T finished round 1 in 174.472 s but also timed out in round 2.
   "T completes where B/R time out" did **not** reproduce. Timeout values are
   caps, not measured completion times.
   B/R 兩輪皆 180 秒逾時；T 第一輪 174.472 秒完成、第二輪亦逾時，該現象未重現；
   逾時秒數是上限、非實測完成時間。
2. **Machine speed differs / 本機速度差**：round 2 was 1.44–1.76× slower in
   wall clock (hardware/load/Node version not isolated). Compare only
   within-round paired reductions; absolute seconds are not comparable
   across rounds/machines.
   第二輪壁鐘慢 1.44–1.76 倍（原因未隔離）；只能比同輪配對降幅，絕對秒數不可跨輪比。
3. **No significance claim / 無顯著性宣稱**：D-010 splits overlap (2,700 test
   observations are not independent; median paired difference is 0);
   D-030A pairing is 3 models × 2 rounds of the same models. All results are
   descriptive. T remains a candidate strategy, not the default.
   切分重疊、中位數為 0、配對僅 3 模型同批兩輪；皆為描述性結果，不宣稱顯著；
   T 維持候選、非預設。
4. **Macro averages / 宏平均**：accuracies are model-equal-weight macro
   averages, not pooled over test observations (D-010 pooled: 1874/2700 vs
   1653/2700). 準確率為模型等權宏平均，非筆次合併。
5. Protocols were locked before each batch but are **not public
   preregistrations**; hashes prove consistency with the archived files, not
   pre-registration. 方案為事前鎖定但非公開預註冊；雜湊僅證明與歸檔一致。
6. D-019A has no appendix/package in the archive (decision deck only);
   D-017A…D-022A packages lack environment records. See `audit/`.
   D-019A 無附錄與套件；D-017A～D-022A 缺環境記載，見審核報告。
