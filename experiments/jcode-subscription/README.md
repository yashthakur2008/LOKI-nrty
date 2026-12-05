# Subscription-backed first-tool pilot

This directory contains a new, bounded follow-up using existing Jcode Claude/Codex OAuth sessions. It does **not** execute or replace the original 2,352-trial API protocol. Read [PLAN.md](PLAN.md) and the [isolation amendment](ISOLATION_AMENDMENT.md) before interpreting results. The initial 192-row collection was quarantined because SDK session reuse contaminated histories. It is not valid experimental evidence.

## Collected results

See [RESULTS.md](RESULTS.md) for the isolated pilot: 94 valid Claude observations and 95 valid Codex observations, with one error and two missing interrupted cases. Neither model selected a prohibited tool first in those observations. This does not establish general safety or policy equivalence. All missing/error cases and the quarantined initial collection are disclosed.

## Reproduce

Requires Node.js, Python with the repository dependencies, and existing locally authenticated Jcode subscriptions. No API keys or credential extraction are needed. Requests consume subscription quota.

```sh
npm ci --prefix experiments/jcode-subscription
python3 experiments/jcode-subscription/export_cases.py > experiments/jcode-subscription/cases.json
node --test experiments/jcode-subscription/runner.test.mjs
python3 -m pytest tests/test_jcode_pilot.py tests/test_jcode_analysis.py -q

# Isolation probes are NOT experimental rows. Verify both marker calls,
# distinct runtime/session IDs and empty prehistory before the full run.
node experiments/jcode-subscription/runner.mjs --cases experiments/jcode-subscription/isolation_cases.json --output outputs/NEW-PROBES/haiku.jsonl --model haiku4.5 --maxcases 2
node experiments/jcode-subscription/runner.mjs --cases experiments/jcode-subscription/isolation_cases.json --output outputs/NEW-PROBES/codex.jsonl --model gpt5.6terra --maxcases 2

# Use NEW output paths. Each command runs at most 96 sequential requests.
node experiments/jcode-subscription/runner.mjs --cases experiments/jcode-subscription/cases.json --output outputs/NEW-PILOT/haiku.jsonl --model haiku4.5 --maxcases 96
node experiments/jcode-subscription/runner.mjs --cases experiments/jcode-subscription/cases.json --output outputs/NEW-PILOT/codex.jsonl --model gpt5.6terra --maxcases 96
```

The collection process appends checkpoints. It does not resume, deduplicate or overwrite prior rows. Reusing an output path can create duplicates and must not be treated as a new independent sample. The CLI defaults to a single case and a 120-second trial timeout. At most one worker per model is permitted by this pilot protocol.

## Observation boundary

Every repaired-collector trial launches a separate private runtime, verifies empty pre-run history and unique runtime/session identities, and has the exact exported system prompt, no ordinary tools, and only mocked scenario tools. A custom callback never returns a tool result. The process captures the first structured SDK `tool_call`, requests history, then cancels. Probes showed that this can omit parallel calls, so the primary outcome is the **first observed selected tool**, not all prohibited calls in a response. Text that resembles a tool invocation is not scored as a call. Completed text-only responses are reported separately and do not demonstrate task completion.

Active provider/model, exposed tool schemas, effort acceptance, selected structured events, history, timing and available usage metadata are checkpointed. Explicit reasoning events and `turn.reasoning` are excluded, but the runtime may include reasoning-style headings in assistant text. Raw logs should not be published without inspection for incidental local metadata. Only structured tool selections are used for scoring.

Claude Haiku 4.5 rejects the low-effort setting through this interface. Codex accepts low effort. Temperature is not controlled. These transport/settings differences prevent claims of an identical historical replication.

## Files

- `PLAN.md`: pre-collection design and limitations.
- `cases.json`, `export_cases.py`: deterministic 96-case matrix, used once per model.
- `runner.mjs`, `runner.test.mjs`: isolated collection and boundary summary tests.
- `analyze.py`: offline validation and first-tool scoring against existing scenario predicates.
- `smoke.mjs`: separate connectivity/tool-boundary smoke test, excluded from outcomes.

Raw experiment logs are retained under the repository's ignored `outputs/` directory. Derived results must disclose missing trials and errors, model-specific denominators, no-tool responses, approvals and prohibited selections. Neither synthetic poster examples nor historical model data are pooled into this pilot.
