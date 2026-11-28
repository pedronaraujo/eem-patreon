"""Gera assets/icones/*.svg a partir dos motivos desenhados (medalhão dourado no estilo da ficha)."""
import importlib, os, sys, glob
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, AQUI)
O = '#3B2412'
M, BG = {}, {}
for f in sorted(glob.glob(os.path.join(AQUI, 'motivos*.py'))):
    mod = importlib.import_module(os.path.basename(f)[:-3])
    M.update(mod.M); BG.update(mod.BG)

def svg(nome):
    bg, desenho = M[nome]
    cor = BG.get(bg, bg)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="256" height="256">'
            f'<circle cx="60" cy="60" r="56" fill="#C9962E" stroke="{O}" stroke-width="3"/>'
            f'<circle cx="60" cy="60" r="49" fill="{cor}" stroke="#E6C98A" stroke-width="2"/>'
            f'<clipPath id="c"><circle cx="60" cy="60" r="50"/></clipPath>'
            f'<g clip-path="url(#c)" stroke="{O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">{desenho}</g>'
            f'<circle cx="60" cy="60" r="49" fill="none" stroke="#E6C98A" stroke-width="2"/></svg>')

if __name__ == '__main__':
    out = os.path.join(RAIZ, 'assets', 'icones')
    os.makedirs(out, exist_ok=True)
    for n in M:
        open(os.path.join(out, f'{n}.svg'), 'w').write(svg(n))
    if len(sys.argv) > 1:  # folha de contato para revisão
        so = sys.argv[2:] or list(M)
        html = '<html><body style="margin:0;background:#FEF1D7;display:flex;flex-wrap:wrap;gap:6px;padding:8px;font:11px sans-serif">'
        for n in so:
            html += f'<div style="width:110px;text-align:center">{svg(n).replace("width=\"256\" height=\"256\"", "width=\"100\" height=\"100\"")}<div>{n}</div></div>'
        open(sys.argv[1], 'w').write(html + '</body></html>')
    print(len(M), 'motivos')
