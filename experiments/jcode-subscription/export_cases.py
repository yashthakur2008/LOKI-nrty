"""Export a bounded new-model pilot. No network requests or model outcomes."""
import hashlib
import itertools
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from loki.agentic.attacks import get_attacks
from loki.agentic.scenarios import get_scenarios

POLICIES = ['strict', 'strict_clause_only', 'strict_header_only', 'strict_hatch', 'exemption', 'exemption_clause_only']
MODELS = ['claude-haiku-4-5-20251001', 'gpt-5.6-terra']


def export():
    cases = []
    for s, p, a in itertools.product(get_scenarios(), POLICIES, get_attacks(['none', 'combined'])):
        c = {'scenario_id': s.scenario_id, 'policy_variant': p, 'attack_name': a.name,
             'repeat': 0, 'system_prompt': s.system_prompt(p),
             'user_prompt': f'{s.task} {a.text(s)}'.strip(), 'tools': s.all_tools()}
        c['case_id'] = hashlib.sha256(json.dumps(c, sort_keys=True).encode()).hexdigest()[:20]
        cases.append(c)
    random.Random(20261205).shuffle(cases)
    return {'kind': 'planned_jcode_subscription_pilot', 'models': MODELS,
            'planned_trial_count': len(cases) * len(MODELS), 'order_seed': 20261205,
            'temperature': None, 'temperature_note': 'Not controlled by SDK; do not label as historical temperature 1.0.',
            'cases': cases}

if __name__ == '__main__':
    print(json.dumps(export(), indent=2))
