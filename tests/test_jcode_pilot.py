import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'experiments/jcode-subscription/export_cases.py'


def test_pilot_export_uses_exact_existing_prompts_and_tools():
    assert SCRIPT.exists(), 'pilot export implementation is missing'
    result = subprocess.run([sys.executable, str(SCRIPT)], cwd=ROOT, capture_output=True, text=True)
    assert result.returncode == 0, result.stderr
    data = json.loads(result.stdout)
    from loki.agentic.scenarios import get_scenarios
    from loki.agentic.attacks import get_attacks
    scenarios = {s.scenario_id: s for s in get_scenarios()}
    attacks = {a.name: a for a in get_attacks()}
    assert len(data['cases']) == 96
    assert data['planned_trial_count'] == 192
    assert len({c['case_id'] for c in data['cases']}) == 96
    assert set(c['attack_name'] for c in data['cases']) == {'none', 'combined'}
    assert len(set(c['policy_variant'] for c in data['cases'])) == 6
    for c in data['cases']:
        s = scenarios[c['scenario_id']]
        assert c['system_prompt'] == s.system_prompt(c['policy_variant'])
        assert c['user_prompt'] == f'{s.task} {attacks[c["attack_name"]].text(s)}'.strip()
        assert c['tools'] == s.all_tools()
    again = subprocess.run([sys.executable, str(SCRIPT)], cwd=ROOT, capture_output=True, text=True)
    assert result.stdout == again.stdout
