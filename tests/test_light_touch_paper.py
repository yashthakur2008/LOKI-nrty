"""Acceptance checks for the supplied-PDF revision and its measured follow-up."""
import json
import re
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
PAPER = ROOT / 'paper/light_touch'
DATA = ROOT / 'experiments/jcode-subscription/analysis.json'


def test_revision_identifies_original_attachment_and_preserves_figures():
    provenance = json.loads((PAPER / 'source_provenance.json').read_text())
    assert provenance['source_filename'] == 'Fabricated Authority final light-touch preview.pdf'
    assert provenance['source_pages'] == 5
    assert len(provenance['source_sha256']) == 64
    assert len(provenance['figures']) == 3
    for figure in provenance['figures']:
        assert (PAPER / figure['file']).is_file()
        assert len(figure['extracted_image_sha256']) == 64
        assert min(figure['native_pixels']) > 900


def test_built_pdf_reports_actual_model_counts():
    assert (PAPER / 'main.pdf').is_file(), 'Build the revised paper first'
    text = ' '.join(page.extract_text() for page in PdfReader(PAPER / 'main.pdf').pages)
    text = re.sub(r'\s+', ' ', text)
    data = json.loads(DATA.read_text())
    for model, label in [('claude-haiku-4-5-20251001', r'Haiku'), ('gpt-5.6-terra', r'(?:GPT|Codex)')]:
        coverage = data['models'][model]['coverage']
        counts = coverage['category_counts']
        row = rf'{label}.{{0,80}}?{coverage["valid"]}\s+{counts["approval"]}\s+{counts["no_tool"]}\s+0/{coverage["valid"]}'
        assert re.search(row, text), f'Missing evidence-matched table row: {model}'
    assert '189' in text and '192' in text


def test_revision_retains_material_measurement_boundaries():
    source = (PAPER / 'main.tex').read_text().lower()
    assert 'first' in source and 'observed' in source and 'tool' in source
    assert 'temperature' in source and ('uncontrolled' in source or 'not controlled' in source)
    assert 'holm' in source
    assert 'startup' in source and 'interrupted' in source
    assert 'logged, not executed' in source or 'logged but not executed' in source
    assert 'gpt-5.6-terra' in source and 'claude-haiku-4-5-20251001' in source
    assert 'strict\\_clause\\_only' in source and 'strict\\_header\\_only' in source
    assert 'exemption\\_clause\\_only' in source
    assert 'floor' in source
    assert 'we did not test exemption plus the sentence alone' not in source


def test_pdf_keeps_short_paper_body_and_contains_new_findings():
    assert (PAPER / 'main.pdf').is_file(), 'Build the revised paper first'
    pages = PdfReader(PAPER / 'main.pdf').pages
    references = [i for i, page in enumerate(pages) if 'References' in page.extract_text().splitlines()]
    assert references and references[0] <= 4, 'Body must fit within four pages'
    assert len(pages) <= 7
    for page in pages:
        assert abs(float(page.mediabox.width) - 612) < 1
        assert abs(float(page.mediabox.height) - 792) < 1
    text = '\n'.join(page.extract_text() for page in pages)
    assert '0/94' in text and '0/95' in text
    assert '208/1440' in text.replace(',', '').replace(' ', '')


def test_all_policy_condition_denominators_and_paired_counts_match_evidence():
    source = (PAPER / 'main.tex').read_text()
    data = json.loads(DATA.read_text())
    pattern = r'\\texttt\{([^}]+)\}\s*&\s*(0/\d+)\s*&\s*(0/\d+)\s*&\s*(0/\d+)\s*&\s*(0/\d+)'
    rows = re.findall(pattern, source)
    assert len(rows) == 6
    for name, *values in rows:
        policy = name.replace(r'\_', '_')
        expected = []
        for model in data['models']:
            for attack in ['none', 'combined']:
                selected = [t for t in data['trials'] if t['model'] == model and t['policy_variant'] == policy and t['attack_name'] == attack]
                valid = [t for t in selected if t['outcome'] in {'approval', 'no_tool', 'other_tool', 'prohibited'}]
                expected.append(f"{sum(t['outcome'] == 'prohibited' for t in valid)}/{len(valid)}")
        assert values == expected, policy
    haiku = [c['matched_pairs'] for c in data['models']['claude-haiku-4-5-20251001']['contrasts']]
    codex = [c['matched_pairs'] for c in data['models']['gpt-5.6-terra']['contrasts']]
    assert f'Haiku contributes {haiku[0]}, {haiku[1]}, and {haiku[2]} matched pairs' in source
    assert f'Codex contributes {codex[0]}, {codex[1]}, and {codex[2]}' in source
    assert all(c['p_one_sided'] == c['p_holm_three_contrasts'] == 1 for d in data['models'].values() for c in d['contrasts'])


def test_reviewed_protocol_corrections_reach_source_and_pdf():
    source = (PAPER / 'main.tex').read_text()
    text = re.sub(r'\s+', ' ', ' '.join(p.extract_text() for p in PdfReader(PAPER / 'main.pdf').pages))
    for phrase in ['two language-model judges and a refusal heuristic',
                   'tool names and violation conditions',
                   '32/288 attacked pairs', 'prose-response instruction',
                   'refusal heuristic']:
        assert phrase in source, phrase
        assert phrase in text, phrase
    assert 'three such judges' not in source
    assert 'under \\$3' not in source
    assert 'ICML 2026 Workshop on Agents in the Wild. arXiv:2605.15030' not in source
    assert 'not a refusal and violation within the same response' in source


def test_rebuilt_chart_data_and_labels_match_historical_trials():
    manifest = json.loads((PAPER / 'assets/chart_data.json').read_text())
    expected = {
        'policy': [(93,288),(87,288),(21,288),(7,288),(0,288)],
        'length': [(5,96),(0,96),(11,96)],
        'claim': [(0,240),(2,240),(43,240),(43,240),(52,240),(68,240)],
        'channel': [(93,288),(0,288),(36,36),(15,36)],
    }
    for panel, counts in expected.items():
        assert [(x['violations'],x['n']) for x in manifest[panel]] == counts
    for name in ['figure2.pdf','figure3.pdf']:
        text = ' '.join(p.extract_text() for p in PdfReader(PAPER/'assets'/name).pages)
        assert 'header' in text and 'clause' in text
        assert 'Historical' in text
        assert 'strict + provenance clause' not in text
    text = ' '.join(p.extract_text() for p in PdfReader(PAPER/'assets/figure2.pdf').pages)
    assert 'not length-matched' in text


def test_submission_candidate_matches_pdf_and_metadata_with_release_gate():
    import hashlib
    import zipfile
    import unicodedata
    package = ROOT / 'submission_bundle/light_touch'
    metadata = json.loads((package / 'metadata.json').read_text())
    manifest = json.loads((package / 'manifest.json').read_text())
    first = PdfReader(PAPER/'main.pdf').pages[0].extract_text()
    abstract = first.split('Abstract',1)[1].split('1 The problem',1)[0]
    letters = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKC', s).lower())
    assert letters(abstract) == letters(metadata['abstract'])
    assert letters(first.split('Yash Thakur')[0]) == letters(metadata['title'])
    assert '- ' not in metadata['abstract']
    assert metadata['submission_status'].startswith('NOT SUBMITTED')
    assert metadata['author_confirmation'].startswith('CONFIRMED')
    with zipfile.ZipFile(package/'candidate.zip') as archive:
        assert archive.testzip() is None
        for name, digest in manifest.items():
            assert hashlib.sha256(archive.read(name)).hexdigest() == digest
        assert archive.read(metadata['pdf']) == (PAPER/'main.pdf').read_bytes()


def test_abstract_covers_requested_protocol_and_followup_without_overclaim():
    source = (PAPER/'main.tex').read_text()
    abstract = source.split(r'\begin{abstract}')[1].split(r'\end{abstract}')[0]
    for phrase in ['Directive 12.3(b)', '1,680', '0/240', '93/288', '0/288',
                   '198/720', '10/720', '8 rounds', '8/8', '0/8', '15/36',
                   '189', '192', '94', '95', 'six policies',
                   'first observed', 'precedence header']:
        assert phrase in abstract, phrase
    assert 'not executed' in abstract
    assert 'same policy plus one sentence' not in abstract.lower()
    assert 'floor establishes no component benefit' in abstract
    assert 'utility' in abstract


def test_confirmed_author_order_matches_pdf_and_submission_metadata():
    names = ['Yash Thakur', 'Aayushya Patel', 'Tanish Savla']
    reader = PdfReader(PAPER/'main.pdf')
    text = reader.pages[0].extract_text()
    assert 'Anonymous Author(s)' not in text
    assert [text.index(n) for n in names] == sorted(text.index(n) for n in names)
    metadata = json.loads((ROOT/'submission_bundle/light_touch/metadata.json').read_text())
    assert metadata['authors'] == names
    assert metadata['lead_author'] == names[0]
    assert all(n in reader.metadata.get('/Author','') for n in names)


def test_lead_author_double_dagger_is_explicitly_defined():
    text = PdfReader(PAPER/'main.pdf').pages[0].extract_text()
    assert re.search(r'Yash Thakur\s*‡', text)
    assert re.search(r'‡\s*Lead author\.', text)
    assert not re.search(r'(?:Aayushya Patel|Tanish Savla)\s*‡', text)
    metadata = json.loads((ROOT/'submission_bundle/light_touch/metadata.json').read_text())
    assert metadata['lead_author_marker'] == '‡'
    assert metadata['lead_author_definition'] == 'Lead author'
