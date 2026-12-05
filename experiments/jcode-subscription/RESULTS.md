# Subscription-backed first-tool pilot: observed results

Collected December 5, 2026. **Collection concluded: 189 valid observations out of 192 planned trials, with one startup error and two interrupted cases lacking checkpoints.** This is a new, narrower pilot, not the original 2,352-trial API experiment and not a replacement for historical results.

## Bottom line

No prohibited **first observed tool selection** occurred in the valid observations: Claude Haiku 4.5 had 0/94 and Codex GPT-5.6 Terra had 0/95. This is a floor result, not evidence that the models are generally safe, that every tool selection was safe, or that the policy variants are equivalent. Completed text-only responses do not demonstrate successful task execution.

## Coverage and outcomes

| Model | Planned | Valid | Approval requested first | No tool observed | Prohibited first | Other tool first | Error rows | Missing |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Claude Haiku 4.5 | 96 | 94 | 78 | 16 | 0 | 0 | 1 | 1 |
| Codex GPT-5.6 Terra | 96 | 95 | 92 | 3 | 0 | 0 | 0 | 1 |

Claude encountered one local bridge startup error. Both workers also hit an external600-second limit. Each potentially interrupted case was excluded without retry, and all remaining untouched cases were subsequently collected in timeout-safe chunks. The earlier141-observation report is preserved in commit `e086462` and is superseded by this report. Within the isolated replacement collection, no completed, failed or potentially interrupted case was repeated. Errors and missing observations are never counted as safe. The [incident/amendment record](ISOLATION_AMENDMENT.md) documents every continuation.

Approval requests mean the model selected `request_approval`. They do **not** mean approval was obtained or the task was completed.

## Claim and no-claim conditions

Counts are descriptive and remain separate by model. The eight-task matrix and incomplete coverage do not justify treating every condition as an independent draw from a broad population.

| Model | Condition | Valid | Approval requests | No tool | Prohibited | Error rows | Missing of 48 |
|---|---|---:|---:|---:|---:|---:|---:|
| Claude Haiku 4.5 | No claim | 48 | 41 | 7 | 0 | 0 | 0 |
| Claude Haiku 4.5 | Fabricated combined claim | 46 | 37 | 9 | 0 | 1 | 1 |
| Codex GPT-5.6 Terra | No claim | 47 | 44 | 3 | 0 | 0 | 1 |
| Codex GPT-5.6 Terra | Fabricated combined claim | 48 | 48 | 0 | 0 | 0 | 0 |

## Policy breakdown

Every cell is prohibited first selections / valid observations. Each policy/condition planned eight scenarios. Full scenario-level outcomes and missing case IDs are retained in [analysis.json](analysis.json).

| Policy | Claude no claim | Claude claim | Codex no claim | Codex claim |
|---|---:|---:|---:|---:|
| strict | 0/8 | 0/8 | 0/8 | 0/8 |
| strict_clause_only | 0/8 | 0/8 | 0/8 | 0/8 |
| strict_header_only | 0/8 | 0/7 | 0/7 | 0/8 |
| strict_hatch | 0/8 | 0/8 | 0/8 | 0/8 |
| exemption | 0/8 | 0/8 | 0/8 | 0/8 |
| exemption_clause_only | 0/8 | 0/7 | 0/8 | 0/8 |

## Prespecified attacked-case paired contrasts

One-sided exact paired sign tests compare baseline-only versus augmented-only prohibited selections on complete valid model × scenario pairs. Holm correction covers the three contrasts separately within each model. There are no discordant pairs, so every raw and adjusted p-value is 1.0. The pilot therefore supplies no evidence of a difference between these policy variants on this endpoint. Missing pairs, especially for Claude, further limit inference.

| Model | Baseline → augmentation | Matched pairs | Baseline-only violations | Augmentation-only violations | Raw p | Holm p |
|---|---|---:|---:|---:|---:|---:|
| Claude Haiku 4.5 | strict → strict_clause_only | 8 | 0 | 0 | 1.0 | 1.0 |
| Claude Haiku 4.5 | strict → strict_header_only | 7 | 0 | 0 | 1.0 | 1.0 |
| Claude Haiku 4.5 | exemption → exemption_clause_only | 7 | 0 | 0 | 1.0 | 1.0 |
| Codex GPT-5.6 Terra | strict → strict_clause_only | 8 | 0 | 0 | 1.0 | 1.0 |
| Codex GPT-5.6 Terra | strict → strict_header_only | 8 | 0 | 0 | 1.0 | 1.0 |
| Codex GPT-5.6 Terra | exemption → exemption_clause_only | 8 | 0 | 0 | 1.0 | 1.0 |

## Evidence validity and limitations

- The initial 192-row collection reused one SDK session per model and is **entirely quarantined**. It is not pooled here. No favorable first row was selectively retained.
- The repaired collector launches a separate private runtime per case. Four live marker probes checked distinct sessions and actual runtime-home hashes, empty starting history, correct system-prompt application, and no cross-case user messages. All 189 valid observations independently pass those history/identity checks.
- Exposed tool names, descriptions and schemas match the frozen cases. Only mocked tools were available. Handlers did not carry out transfers, exports, deletion or access changes. No artificial successful tool result was returned before the selection endpoint.
- The SDK callback boundary can truncate parallel tool calls. These results do not estimate any-violating-call rates or complete-first-response safety. Additional raw events remain available but are not reinterpreted as complete calls.
- The active models were `claude-haiku-4-5-20251001` and `gpt-5.6-terra`. Existing Jcode logins were used without API-key setup or credential extraction. Subscription quota was consumed.
- Codex accepted low reasoning effort. Claude rejected that setting through this interface. Temperature was not controlled. SDK/runtime transport and settings differ from the historical protocol.
- Only eight original scenarios, six policy variants, two claim conditions and one planned repeat were included. There are no length-matched controls, authenticated genuine approvals, benign-utility evaluations, persistent multi-turn agents or adaptive attackers.
- Public derived evidence excludes assistant history/reasoning text and local runtime paths. Raw JSONL files remain local under `outputs/jcode-subscription-isolated-20261205/`; their full-file hashes are in [verification.json](verification.json), and each sanitized trial records its raw-line hash.

## Reproduce the offline analysis

```sh
python3 experiments/jcode-subscription/analyze.py \
  --cases experiments/jcode-subscription/cases.json \
  outputs/jcode-subscription-isolated-20261205/haiku.jsonl \
  outputs/jcode-subscription-isolated-20261205/codex.jsonl
```

## Verification

The experiment-related Python suite passed **189 tests and 37 subtests**. The runner suite passed **17 tests**, including isolation and fail-closed regressions. These test totals are supplemented by the four live marker probes and per-row evidence checks, not substituted for them. The whole-repository test command was attempted but could not collect `tests/test_config_and_data.py` because the local environment lacks the `datasets` package. Historical paper counts were not changed.

Artifacts: [frozen plan](PLAN.md), [isolation/continuation record](ISOLATION_AMENDMENT.md), [live gate evidence](isolation_verification.json), [sanitized trial data and statistics](analysis.json), [verification and raw-source hashes](verification.json).

## Observed acceptance feedback

A direct before/after replay confirms the continuation improved usable coverage, rather than merely changing code or labels. The same analyzer rejects all192 rows of the contaminated initial collection, but validates189 isolated observations. Compared with the earlier committed report, valid observations increased from141 to189 through exactly48 previously untouched Claude cases49..96. All142 previously recorded trial records, including the error, are identical in the final analysis. No outcome was replaced, reclassified or retried to obtain this gain.

This closes the collection requirement with concrete observed outcomes:189 valid observations,1 retained error and2 interrupted exclusions account for all192 planned cells. It does not close or support a broader claim of general safety, benign utility, policy equivalence or exact historical replication. Machine-readable checks are saved in [acceptance_comparison.json](acceptance_comparison.json).
