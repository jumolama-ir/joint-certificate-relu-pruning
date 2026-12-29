# 劉維立 D-030A 追加確認實驗
本套件包含 2026-12-28 新增的 T 版本、凍結 B/R 版本、四個獨立模型及全部排程與結果。延續 12/22、23 的先導及補驗；非重複覆寫。數學推導見 THEORY.md。B=原 D-029A C；R=精確 gcd/Q/cmp；T=R+索引化延遲軌跡。G/L 先導未啟用。原 D026 靜態核驗在所有模式均保留。
## 重現
在解壓後的目錄，先檢查 SHA256SUMS。Node v24.24.0、Python sklearn 1.8.0、numpy 2.3.5（亦附 environment.txt）。不必重訓即可使用 models/。
1. 選擇性重訓：`OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python train.py`，套件版本變化可能改變量化模型。
2. `D030_CORE=1 node test-core030.js`
3. `D026_MODE=TSC D027_MODE=B D028_MODE=B D029_MODE=C D030_CORE=1 D030_TRAJ=1 node traj/test-lift.js lift-tests.json`
4. `D030_CORE=1 node test-traj.js > test-traj.json`
5. `python run-confirm.py`（重跑將覆寫 results，請先備份；單次等上限 75/120/180/180秒；預定三模式全數執行，無同時進行其他耗 CPU 工作）
6. `python summarize.py`
7. `python audit-confirm.py`（獨立 Fraction 訓練點與最終權重/預測）
8. `D026_MODE=TSC D027_MODE=B D028_MODE=B D029_MODE=C node baseline/width.js models/*.json > widths.json`
9. 選擇性較慢幾何覆核：`python audit030.py results/<模型名稱>-T.json`（所有接受軌跡 4 個參數點；非全集連續證明）
原始資料：results/log.json、各執行 JSON、checkpoint（如有）、summary.json/csv。既有的三個歷史補驗 ZIP 另列於 prior/，原始數據保留，不將不同日期或不同 cap 的數字混成當日配對。

## 來源與本次增補
先導：2026-12-22「D-030A 精確大整數與高維先導重現套件」。
較寬模型補驗：2026-12-23「D-030A 高維較寬模型補充重現套件」。
11–12 維真剪枝：2026-12-23「D-030A 11至12維真剪枝補驗重現套件」。
原 ZIP 放在 prior/；其內既有 SHA256SUMS 已逐項檢查。這三組歷史模型與流程耗時不與本次新種子配對加總。本次 T 僅為修改後的候選版本；12 維新種子 B/R 的 180 秒逾時保留，T 完成，不以 180 秒當作原版實測秒數。
獨立幾何抽點覆核：`python geometry-audit.py`，所有成功 T 模型獨立分程序、每模型 180 秒上限，首個接受路徑 t=1/2、1，加上最終圖、誤差、權重與預測；有限探測不取代全連續證明。
