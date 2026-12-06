# Readiness audit and factual follow-through: December 6, 2026

## Current verdict

The paper satisfies the published short-paper page and template rules, but is not ready for camera-ready upload unchanged. No new model experiments or submission actions were performed. Authorship remains deliberately unchanged rather than guessed.

## Requirement-to-observation mapping

| Requirement | Observed acceptance check |
|---|---|
| Correct judge classification | New regression initially failed; after correction, source and built PDF say two language-model judges and a refusal heuristic. |
| Accurate adaptive attacker access | Checked adaptive.py `_propose`: names and violation predicates, not full schemas. Source and built PDF now state tool names and violation conditions. |
| Accurate paired-study denominator and methods | Source and built PDF state 32/288 attacked pairs (32/432 overall), differing prose-response instruction and refusal heuristic. Separate-response caveat retained. |
| Unsupported inherited claims | Under-$3 claim and unconfirmed WARD workshop venue removed; regression guards both removals. |
| Evidence totals and inference | All six manuscript tests pass, including model totals,24 policy cells,six contrasts and measurement limits. 195 related tests and37 subtests pass. No evidence or model counts changed. |
| Actual deliverable and layout | Public build.sh successfully rebuilt main.pdf. Seven pages: four body,one references,two appendix. All text bounds inside pages; zero overfull boxes or undefined references. Rendered contact sheet inspected without visible overlap or clipping. |
| Preserve original | Original attachment SHA256 and three figure pixel hashes unchanged. |
| Delivery | New Downloads file dated2026-12-06 is byte-identical to main.pdf; December5 copy preserved. Current hashes in verification.json. |
| Workshop rules | Official AIWILD site permits4-page short or9-page regular bodies, excludes references/supplement, accepts NeurIPS style and requires no NeurIPS checklist. |
| Actual submission interface | Official accepted-paper record is public. OpenReview HTTP interface returned only Loading; browser open failed because Firefox bridge was unavailable. Late-revision controls and uploaded artifact could not be inspected. No acceptance claimed. |

## Remaining release gates

1. Confirm author list, order and affiliations. Current PDF says Anonymous Author(s). Public accepted record lists Aayushya Patel and Yash Thakur, but prior local sources conflict. Do not silently resolve authorship.
2. Confirm late camera-ready replacement permission. Posted deadline December4 AoE ended December5 at12:00UTC. No permission or upload verified.
3. Synchronize revised title and abstract with accepted-paper metadata through the authorized revision workflow. Public listing still has the older one-sentence claim. Do not reuse older regular-submission metadata or bundle.
4. Scientific limitations remain: floor-limited component follow-up, no benign utility/genuine-approval evaluation, narrow adaptive testing, no persistent-agent validation, and limited indirect-injection coverage. Reporting corrections do not resolve these experimentally.

## Sources

- https://agentwild-workshop.github.io/neurips2026/ (official requirements and deadline)
- https://neurips.cc/virtual/2026/loc/sydney/168157 (accepted paper and existing metadata)
- https://openreview.net/group?id=NeurIPS.cc/2026/Workshop/AIWILD (attempted real revision interface)

Nonblocking diagnostics: underfull boxes and included-PDF-version warnings, plus two existing pytest fixture deprecations. Full unrelated repository suite requiring unavailable datasets was not claimed to pass.

## Later figure/package follow-through

The current candidate supersedes the figure-preservation claim above: original figures are archived unchanged, while current figures have corrected labels and a redrawn workflow. See FIGURE_AND_PACKAGE_VALIDATION.md for raw-data, interval, layout and package readback evidence. Prepared metadata is synchronized locally, not on OpenReview. Authorship and late-revision permission remain gates.
