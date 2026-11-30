"""Liga todos os itens (deste módulo e do sistema) a um ícone e grava o mapa em ../eem-ficha-personalizada/data/icones.json."""
import json, glob, os, sys, collections
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI)); HOME = os.path.dirname(RAIZ)
sys.path.insert(0, AQUI)
from mapa import motivo, norm
import gerar
CLASSE = {'bard': 'alaude', 'knight-errant': 'escudo_brasao', 'gnome': 'cogumelo', 'rascal': 'mao_leve', 'dungeoneer': 'porta_masmorra',
          'loyal-chum': 'aperto_mao', 'witch': 'chapeu_bruxa', 'wizard': 'chapeu_mago', 'unicorn': 'unicornio', 'tycoon': 'cartola'}
PADRAO = {'ability': 'estrela_magica', 'perk': 'estrela_magica', 'quirk': 'objeto_estranho', 'gear': 'mochila', 'component': 'cristal'}
FONTE = {'bard': 'bard', 'knight errant': 'knight-errant', 'gnome': 'gnome', 'rascal': 'rascal', 'dungeoneer': 'dungeoneer', 'loyal chum': 'loyal-chum',
         'witch': 'witch', 'wizard': 'wizard', 'unicorn': 'unicorn', 'tycoon': 'tycoon'}

def itens():
    for f in glob.glob(os.path.join(RAIZ, 'packs/_source/**/*.json'), recursive=True):
        d = json.load(open(f))
        if d.get('type') in PADRAO:
            fl = (d.get('flags') or {}).get('eem-patreon') or {}
            yield 'mod', f, d, [d['name'], fl.get('nome_en'), fl.get('nome_pt')], fl.get('classe')
    vistos = set()
    def walk(x):
        if isinstance(x, dict):
            if x.get('type') in PADRAO and 'name' in x and 'system' in x:
                yield x
            for v in x.values(): yield from walk(v)
        elif isinstance(x, list):
            for v in x: yield from walk(v)
    for f in glob.glob(os.path.join(HOME, 'sysdump/**/*.json'), recursive=True):
        try: d = json.load(open(f))
        except Exception: continue
        for x in walk(d):
            k = (x['type'], x['name'])
            if k in vistos: continue
            vistos.add(k)
            yield 'sis', None, x, [x['name']], FONTE.get(norm(x['system'].get('source', '')).replace('-', ' '))

def habilidades_bestiario():
    """Habilidades dos adversários do Bestiário (para as cartas da ficha ilustrada de adversário)."""
    import re
    vistos = set()
    for f in sorted(glob.glob(os.path.join(HOME, 'eem-besti-rio-ptbr/packs/_source/adversarios/*.json'))):
        d = json.load(open(f))
        if d.get('type') != 'adversary': continue
        for n, t in re.findall(r'<p>\s*<strong class="ability">(.*?)</strong>(.*?)</p>', d['system'].get('description', ''), re.S):
            n = re.sub(r'<[^>]+>', '', n).strip()
            n = re.sub(r'\s*\(((?:Cp|B|Cm)(?:\s*,\s*(?:Cp|B|Cm))*)\)\s*$', '', n)
            if n in vistos: continue
            vistos.add(n)
            yield n, t

def chave(n):
    return ' '.join(norm(n).replace('*', '').split())

if __name__ == '__main__':
    mapa, est, sem = {}, collections.Counter(), []
    uso = collections.Counter()
    for orig, f, d, nomes, classe in itens():
        m, onde = motivo(nomes, d.get('system', {}).get('description', ''))
        if not m:
            m, onde = CLASSE.get(classe) or PADRAO[d['type']], 'padrao'
            sem.append(f"{d['type']}: {d['name']}")
        est[(orig, onde)] += 1; uso[m] += 1
        for n in nomes:
            if n: mapa.setdefault(chave(n), m)
        if f and '--gravar' in sys.argv:
            d['img'] = f'modules/eem-patreon/assets/icones/{m}.svg'
            json.dump(d, open(f, 'w'), ensure_ascii=False, indent=2); open(f, 'a').write('\n')
    for n, t in habilidades_bestiario():
        m, onde = motivo([n], t)
        est[('bestiario', onde or 'padrao')] += 1
        mapa.setdefault(chave(n), m or 'pata')
    # O mapa nome -> ícone é usado pela ficha ilustrada, que mora no módulo eem-ficha-personalizada (repositório vizinho).
    destino = os.path.join(RAIZ, '..', 'eem-ficha-personalizada', 'data', 'icones.json')
    json.dump(dict(sorted(mapa.items())), open(destino, 'w'), ensure_ascii=False, indent=0)
    print(est); print('motivos usados', len(uso), 'de', len(gerar.M)); print('nunca usados', [m for m in gerar.M if m not in uso])
    open('/tmp/claude-0/-home-user/b71de18b-b531-5709-86ee-9552fa5c841d/scratchpad/sem_icone.txt', 'w').write('\n'.join(sem))
    print('mais usados', uso.most_common(15))
