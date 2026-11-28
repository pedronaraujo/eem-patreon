"""Extrai a arte dos PDFs do Patreon (uso privado da mesa) para assets/art/.
Uso: python3 tools/extrair_arte.py <pasta-dos-pdfs>"""
import sys, re, io, pathlib, fitz
from PIL import Image
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'art'
out.mkdir(parents=True, exist_ok=True)
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
def rgba(doc, xref, smask):
    pix = fitz.Pixmap(doc, xref)
    if pix.n - pix.alpha >= 4: pix = fitz.Pixmap(fitz.csRGB, pix)
    im = Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')
    if smask:
        m = Image.open(io.BytesIO(fitz.Pixmap(doc, smask).tobytes('png'))).convert('L')
        if m.size != im.size: im = im.resize(m.size, Image.LANCZOS)
        im.putalpha(m)
    im.thumbnail((900, 900))
    return im
def save(doc, page, name):
    imgs = sorted(doc[page].get_images(full=True), key=lambda i: -i[2] * i[3])
    if not imgs: return
    x = imgs[0]; rgba(doc, x[0], x[1]).save(out / f'{name}.webp', 'WEBP', quality=85)
    print('ok', name)
for cls in ('witch', 'wizard', 'unicorn', 'tycoon'):
    doc = fitz.open(src / f'{cls}.pdf')
    for p in range(len(doc)):
        if doc[p].get_images(): save(doc, p, f'classe-{cls}'); break
doc = fitz.open(src / 'new-folk-april-2025.pdf')
for p in range(len(doc)):
    if not doc[p].get_images(): continue
    lines = [l.strip() for l in doc[p].get_text().split('\n') if l.strip()]
    nm = next((l for l in lines if l.isupper() and len(l) < 30 and not l.isdigit()), lines[0] if lines else f'p{p}')
    save(doc, p, 'povo-' + slug(nm))
