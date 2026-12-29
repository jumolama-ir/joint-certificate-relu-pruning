# osaudit notes

- Tool: osaudit 0.9.0 (Python 3.13). Command: `osaudit` at repo root. Result at packaging time: exit 0, no findings.
- `results/headline.json` was produced by `osaudit run` from
  `analysis/headline_results.py` over committed data files, with provenance
  (command, input sha256, commit, time anchor). The run is unlabelled;
  the paper itself states the comparisons are descriptive with no
  significance claim.
- Headline empirical numbers (D-010 20-model paired comparison incl.
  per-model and pooled values, D-030A two timing rounds, counterexample
  t=0.75 / cells 3->4) trace to `results/headline.json`.
- `osaudit.toml` contains per-occurrence `[[numbers.allow]]` entries for
  numbers not produced by the headline study: publication years, DOI/arXiv
  identifiers, section/theorem/table numbers, mathematical constants and
  parameters of the theoretical paper.
- Known gap: historical acceleration-stage numbers in the paper (e.g.
  2.58%, 7.8%, 102.62s -> 76.73s) are allow-listed with that reason; their
  original D-015A-D-029A packages are inventoried in `audit/audit_repro.md`
  but are not included in this headline repository. Including those
  packages (about 20 MB of zips) would close this gap.
- Original large result JSONs under `data/` are committed for recomputation
  but are not declared as osaudit results files: declaring them made the
  audit run for minutes (chance-match over raw arrays). Curated values are
  in `results/headline.json` instead.
