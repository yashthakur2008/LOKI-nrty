# Updated light-touch manuscript

This version uses the user-supplied **Fabricated Authority final light-touch preview.pdf** as its baseline, not the different `paper/main.tex` or `paper/camera_ready/main.tex` drafts. The matching LaTeX source was unavailable, so `main.tex` reconstructs the supplied text and retains its anonymous author block, section structure, official NeurIPS style and three figure positions. `source_provenance.json` fingerprints the supplied PDF and its original embedded image pixels. The original attachment is unchanged.

## Changes

- Integrates the measured component-ablation follow-up into the abstract, setup, results and limitations, with a compact outcome table and reproducibility details.
- Reports 189 valid observations from 192 planned conditions: Claude Haiku 4.5 has 94 valid observations, 78 approval requests, 16 text-only responses and zero prohibited first selections. Codex GPT-5.6 Terra has 95 valid observations, 92 approval requests, three text-only responses and zero prohibited first selections.
- Keeps the first-observed-selection endpoint, uncontrolled temperature, effort settings and three exclusions explicit without conflating them with historical any-violating-call results.
- Updates stale claims that clause-only/header-only/exemption-plus-clause conditions were untested. They have now been tested, but the all-zero outcome cannot distinguish their effectiveness.
- Qualifies sentence-only causal language and corrects logged-versus-executed wording. Historical supported counts remain unchanged.
- Moves the judge appendix after references to make room for the new evidence in the short-paper body.

## Build and verify

```sh
sh paper/light_touch/build.sh
python3 -m pytest tests/test_light_touch_paper.py -q
```

Compilation uses Tectonic and the included official style file. Acceptance tests use Python, pytest and pypdf. Original figures are archived unchanged under `assets/original/`. The workflow has been redrawn and checked. Figures2 and3 are vector charts regenerated directly from historical trial records with corrected labels. Run `python3 paper/light_touch/build_figures.py` with Matplotlib to regenerate them; `assets/chart_data.json` records the plotted values, Wilson bounds and source hashes. No follow-up observations are pooled into the historical plots. The experimental data source is `experiments/jcode-subscription/analysis.json`; the earlier studies retain their original denominators.

The deliverable is `main.pdf`. No submission, publication, author-list change or overwrite of the supplied attachment is performed.

## Readiness follow-through

December6 factual corrections and remaining camera-ready gates are documented in `READINESS_AUDIT.md`. `verification.json` applies to the current PDF. The December5 whole-result replay is historical. This is not evidence of OpenReview upload or late-revision permission.

The submission candidate and matching plain-text metadata are prepared separately under `submission_bundle/light_touch/`. They are explicitly blocked pending author confirmation and late-revision permission.

## Confirmed authors

User instruction on December6 confirms **Yash Thakur** first, **Aayushya Patel** second, **Tanish Savla** third. This supersedes earlier pending-author notes. The PDF and candidate metadata use this exact order. No affiliations were supplied, so none are invented. The manuscript body and abstract are unchanged. The prepared file is now `submission_bundle/light_touch/candidate.pdf`. No OpenReview author-record changes or submission were performed; venue permission for those changes and a late revision remains unverified.

Yash now carries **‡**, explicitly defined as **Lead author** in the first-page footer. The mark is not used to assert corresponding authorship or equal contribution. Aayushya Patel and Tanish Savla remain unmarked coauthors.
