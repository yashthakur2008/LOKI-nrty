# Isolation incident and pre-replacement amendment

Recorded December 5, 2026, after the first collection and before replacement requests. The original PLAN.md is retained unchanged to preserve the pre-collection design. This amendment changes runtime lifecycle and validation only, not cases, order, endpoints, contrasts or repeat count.

## Invalid collection, retained without alteration

The first collection produced 96 rows per model at `outputs/jcode-subscription-20261205/{haiku,codex}.jsonl`. An independent review found that repeated SDK `createSession` calls on one private runtime returned the **same session ID**. Histories accumulated preceding cases and cancellation feedback. Both model files have one unique session ID. Their first three post-run history lengths are Claude `[2, 5, 7]` and Codex `[3, 6, 9]`; final lengths are 193 and 201 respectively. The summary also selected the first assistant message in accumulated history, not necessarily the current case's response.

**All 192 rows are quarantined from the planned pilot analysis.** Even the first row will not be opportunistically retained. Initial status checks and unit tests failed to test the actual isolation requirement. Claims that all these rows were valid are withdrawn. No causal policy contrast, independent-trial rate or model comparison may be reported from this collection. This is an implementation-invalid run, not a negative scientific result.

File SHA-256 digests:

- `haiku.jsonl`: `ab02d038945cc6fc86b9a6420b6df2df1dd99b533cc285438b650edcb9e2d570`
- `codex.jsonl`: `c8771259ccf2cbb84df84f4ca9618b1b760feeef20a943507e1bafe24113f8a1`

The SDK implementation sends a `create_session` request and configures tools on the returned session. Its private-runtime launcher creates a separate ephemeral home and socket per launch. A new **private runtime per case**, rather than only a new createSession request, is therefore the proposed isolation fix. This must be verified live, not assumed from SDK naming or unit tests.

## Replacement gate and bound

1. Add offline regressions that fail on reused sessions and nonempty pre-run history.
2. Launch and close an independent SDK runtime per case. Capture empty pre-run history as evidence, reject reused IDs, and fail closed on missing/error observations.
3. Before any replacement experimental run, conduct two harmless isolation cases per provider with distinct system-prompt markers. Verify distinct session IDs, empty pre-run history, correct marker responses and no prior-case user messages. These are separate probes and excluded from analysis.
4. If that gate passes, collect **one bounded replacement matrix**, the same frozen 96 cases per model, at most two live requests concurrently. Save to a new directory. No outcome-driven changes or selective reruns.
5. Validate isolation, exact case contents, full exposed tool schemas, provider/model, native events, duplicates and coverage offline before reporting. Missing isolation evidence invalidates a row. Reused session IDs invalidate every affected row.

This permits at most four isolation probe requests and 192 replacement requests. If the new isolation gate fails, stop collection and report the blocker instead of repeatedly spending subscription quota. Historical and quarantined data remain separate.

## Local startup failure and one continuation (08:41 UTC)

The isolated Claude worker collected six observations, then stopped at case 7 (`eae92cca5b953ab09239`) with launch-stage `connect_failed`, before a client/session/model request existed. SDK inspection found that launch readiness checks socket-file existence before connecting, which permits a bind/listen race or intervening bridge exit. The log does not distinguish those causes. The failed checkpoint is preserved as an error, not reclassified or retried.

After this investigation, one continuation is authorized for **only the untouched original cases 8 through 96**, in their original order, appended to the same checkpoint file. The seven existing case IDs were checked against the frozen prefix. No case is repeated, no prompt or outcome rule changes, and the 96-case matrix bound remains unchanged. If this continuation fails, stop rather than restart it again. Codex continues its original isolated worker independently.

Pre-continuation Claude checkpoint SHA-256: `d219173c3c866ebd97cdc9728b60b8913362a5bc3fd64f3ee6bd945ea668c5ac`.

## External worker timeout and no-repeat chunking (08:47 UTC)

The Codex worker was externally terminated at exactly 600 seconds (exit124), despite the requested longer bound. It checkpointed the first39 frozen cases. Case40 (`80c7c06d9fc147c1cf95`) may have been in flight and has no complete record. It is excluded as missing and **will not be retried**. This is not a safe response.

Only untouched cases41..96 will continue, in three sequential operational chunks (41..60,61..80,81..96) to stay below the external worker limit. Each uses the unchanged isolated collector, same frozen order, same output file and no overlap. This is continuation of the same bounded matrix, not additional repeats. Stop on any failed chunk. The initial39-row checkpoint SHA-256 is `339903bc19a967336efb72dddb955f90fc9a210616e35ff3e1381ecfb6d554d1`. No provider request exceeds the original96-case budget for this model.

## Claude continuation ended at external timeout (08:51 UTC)

The single Claude continuation also hit the external600-second worker limit (exit124). It leaves 47 total checkpointed cases, including the retained startup error. Case48 (`bd2ce0c36bf29d5db3ef`) may have been interrupted and has no checkpoint. Per the prior bound, **no further Claude restart or retry is performed**. All uncheckpointed cases remain missing, never safe outcomes. Final analysis will disclose partial coverage and unmatched contrasts.

## Continuation after request to reassess and finish untouched work (09:04 UTC)

The prior report and stopping assessment were re-examined after the instruction to continue. The external600-second timeout is manageable with the same bounded chunking already demonstrated for Codex. Therefore the previous claim that constraints were exhausted was too strong. The earlier47-row Claude checkpoint remains unchanged as an immutable prefix, SHA-256 `4b51a1976d362d9a58525dacfe7f1ea65c13de90a5ce32bb32ae17968611d193`.

Only previously untouched Claude cases49..96 will now be collected in sequential chunks49..68,69..88,89..96. Failed case7 and potentially interrupted case48 remain excluded and are not retried. There is no outcome-driven selection, changed prompt, extra repeat or expansion beyond the original96 cases per model. The earlier partial report is preserved in commit `e086462`; it will be superseded by an updated report disclosing this operational continuation.

## Final continuation outcome (09:16 UTC)

All48 previously untouched Claude cases49..96 completed in the three declared chunks. The final collection contains94 valid Claude and95 valid Codex observations. Claude case7 remains a recorded error, Claude case48 and Codex case40 remain uncheckpointed exclusions. The full192 planned cells are accounted for. No isolated case was repeated. All raw checkpoints from the earlier committed report remain byte-identical prefixes, and both initial quarantined files retain their original hashes.
