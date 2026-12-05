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
