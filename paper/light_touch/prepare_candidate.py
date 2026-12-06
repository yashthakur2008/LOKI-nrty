"""Package a checked candidate; this does not authorize or perform submission."""
import hashlib
import json
import re
import shutil
import zipfile
from pathlib import Path

from pypdf import PdfReader

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'submission_bundle/light_touch'


def plain(text):
    text = re.sub(r'\\(?:texttt|emph)\{([^{}]*)\}', r'\1', text)
    text = text.replace("``", '"').replace("''", '"')
    return re.sub(r'\s+', ' ', text.replace('\\\\',' ').replace(r'\_', '_').replace(r'\%', '%')).strip()


def main():
    source = (HERE / 'main.tex').read_text()
    title = plain(re.search(r'\\title\{([^{}]*)\}', source).group(1))
    abstract = plain(source.split(r'\begin{abstract}')[1].split(r'\end{abstract}')[0])
    pages = PdfReader(HERE/'main.pdf').pages
    assert len(pages) == 7 and 'References' in pages[4].extract_text().splitlines()
    authors = ['Yash Thakur', 'Aayushya Patel', 'Tanish Savla']
    first = pages[0].extract_text()
    assert 'Anonymous Author(s)' not in first
    assert [first.index(n) for n in authors] == sorted(first.index(n) for n in authors)
    OUT.mkdir(exist_ok=True)
    metadata = dict(title=title, abstract=abstract,
        track='Short paper (4 main-content pages; references and appendices excluded)',
        authors=authors, lead_author=authors[0], lead_author_marker="‡",
        lead_author_definition="Lead author", affiliations=[],
        author_confirmation='CONFIRMED by user December6: Yash Thakur first, Aayushya Patel second, Tanish Savla third. No affiliations supplied in this instruction; none added.',
        keywords=['agent safety','fabricated authority','prompt injection','tool-use evaluation'],
        submission_status='NOT SUBMITTED; late camera-ready revision permission and submission approval required',
        pdf='candidate.pdf',
        code_url='https://github.com/yashthakur2008/LOKI-nrty/tree/revision/camera-ready-2026-12')
    (OUT/'metadata.json').write_text(json.dumps(metadata,indent=2)+'\n')
    shutil.copy2(HERE/'main.pdf',OUT/metadata['pdf'])
    (OUT/'README.md').write_text('# Submission candidate, not final upload authorization\n\nPDF and metadata match the latest manuscript. Four body pages, one references page, two appendix pages. Confirmed author order: Yash Thakur, Aayushya Patel, Tanish Savla. Affiliations are omitted because none were supplied in the author instruction. The public accepted record previously listed two authors; confirm the venue permits adding Tanish Savla and changing author order before altering that record. Confirm late camera-ready revision permission and synchronize title/abstract with OpenReview. Do not reuse older regular-track bundles. No submission has been performed.\n')
    names=[metadata['pdf'],'metadata.json','README.md']
    manifest={name:hashlib.sha256((OUT/name).read_bytes()).hexdigest() for name in names}
    (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    with zipfile.ZipFile(OUT/'candidate.zip','w',zipfile.ZIP_DEFLATED) as archive:
        for name in [*names,'manifest.json']:archive.write(OUT/name,name)
    with zipfile.ZipFile(OUT/'candidate.zip') as archive:
        assert archive.testzip() is None
        for name,digest in manifest.items():assert hashlib.sha256(archive.read(name)).hexdigest()==digest
    print('Candidate packaged and ZIP readback verified. Author order confirmed. NOT SUBMITTED; venue permission for late revision and author-record changes remains unverified.')


if __name__ == '__main__':
    main()
