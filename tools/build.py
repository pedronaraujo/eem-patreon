"""Gera packs/_source/** e data/criacao.json a partir de dados/**.yaml.

Uso: python3 tools/build.py && node tools/compile-packs.mjs
IDs são determinísticos (hash da chave), então reconstruir não quebra links.
"""
import glob
import hashlib
import html
import json
import pathlib
import re
import shutil

import yaml
import sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / 'icones'))
from mapa import motivo as motivo_icone  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
DADOS = ROOT / 'dados'
SRC = ROOT / 'packs' / '_source'
MOD = 'eem-patreon'
SYS = 'land-of-eem-rpg'
STATS = {
    'coreVersion': '14.369', 'systemId': SYS, 'systemVersion': '2.2.4',
    'createdTime': 1795900000000, 'modifiedTime': 1795900000000, 'lastModifiedBy': None,
    'compendiumSource': None, 'duplicateSource': None, 'exportSource': None,
}

SKILLS = {
    'charm': 'Charme', 'inspire': 'Inspirar', 'mettle': 'Brio', 'perception': 'Percepção',
    'athletics': 'Atletismo', 'intimidate': 'Intimidação', 'might': 'Potência', 'vitality': 'Vitalidade',
    'nimbleness': 'Agilidade', 'search': 'Busca', 'sneak': 'Furtividade', 'trickery': 'Trapaça',
    'lore': 'Conhecimento', 'realms': 'Terras', 'tinker': 'Gambiarra', 'wilderness': 'Sobrevivência',
    'treasurehunting': 'Caça ao Tesouro',
}
SKILL_PT = {v: k for k, v in SKILLS.items()}
CONDICOES = {
    'Apavorado': 'frightened', 'Atordoado': 'stunned', 'Cansado': 'tired', 'Cego': 'blinded',
    'Enfeitiçado': 'ensorcelled', 'Enfraquecido': 'weakened', 'Engolfado': 'engulfed', 'Enredado': 'entangled',
    'Envenenado': 'poisoned', 'Ferido': 'wounded', 'Inconsciente': 'unconscious', 'Lento': 'slowed',
    'Paralisado': 'paralyzed', 'Prostrado': 'prone', 'Queimando': 'burning', 'Sangrando': 'bleeding',
    'Surdo': 'deafened',
}
IMG = {
    'ability': f'systems/{SYS}/assets/tokens/ability.webp',
    'perk': f'systems/{SYS}/assets/tokens/perk.webp',
    'quirk': f'systems/{SYS}/assets/tokens/quirk.webp',
}
CORE_CLASS_ART = {'bard': 'bard.png', 'knight-errant': 'knight.png', 'gnome': 'gnome.png', 'rascal': 'rascal.png',
                  'dungeoneer': 'dungeoneer.png', 'loyal-chum': 'chum.png'}
CORE_FOLK_ART = {'welkins': 'welkin', 'whalens': 'whalen', 'boggles': 'boggle', 'bogrils': 'bogril', 'bugbears': 'bugbear',
                 'imps': 'imp', 'skeletons': 'skeleton', 'gnomes': 'gnome', 'goblins': 'goblin', 'mushrums': 'mushrum',
                 'gelatinous-goos': 'goo', 'humans': 'human', 'shryms': 'shrym', 'wugs': 'wug', 'boggarts': 'boggart',
                 'quortles': 'quortle'}


# ---------------------------------------------------------------- utilidades
def gid(*parts):
    h = hashlib.sha1(('|'.join(map(str, parts))).encode()).digest()
    alpha = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    n = int.from_bytes(h, 'big')
    out = ''
    for _ in range(16):
        n, r = divmod(n, 62)
        out += alpha[r]
    return out


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', str(s).lower()).strip('-')


def pt_basico(o):
    """Livro Básico: o nome oficial em português vira o nome; o original fica em nome_en."""
    if isinstance(o, dict):
        if o.get('nome_pt') and 'nome' in o:
            if o['nome_pt'] != o['nome']:
                o['nome_en'] = o['nome']
            o['nome'] = o.pop('nome_pt')
        for v in o.values():
            pt_basico(v)
    elif isinstance(o, list):
        for v in o:
            pt_basico(v)
    return o


TERRA_PT = {}
# Nomes originais em inglês do que foi traduzido na v1.1.0. Mantêm estáveis os IDs que nascem do nome
# (adversários, pastas e tabelas dos diários), a escolha dos ícones e o reconhecimento das fichas antigas.
NOMES_EN = json.loads((DADOS / 'nomes-en.json').read_text(encoding='utf-8'))


def load(p):
    d = yaml.safe_load(open(p, encoding='utf-8'))
    if pathlib.Path(p).name.startswith(('basico', 'terras-natais-basico')):
        pt_basico(d)
        for t in (d.get('terras_natais') if isinstance(d, dict) else None) or []:
            if t.get('nome_en'):
                TERRA_PT[t['nome_en']] = t['nome']
    if isinstance(d, (list, dict)):
        for x in (d if isinstance(d, list) else d.get('povos', [])):
            if isinstance(x, dict) and x.get('terras_natais'):
                x['terras_natais'] = [TERRA_PT.get(n, n) for n in x['terras_natais']]
    return d


def enrich(txt):
    """Texto simples -> HTML com testes clicáveis e rolagens inline."""
    if txt is None:
        return ''
    t = html.escape(str(txt).strip(), quote=False)
    # rolagens [[/r X]] já escritas nos dados
    keep = {}

    def stash(m):
        k = f'\u0000{len(keep)}\u0000'
        keep[k] = m.group(0)
        return k
    t = re.sub(r'\[\[/r [^\]]+\]\]', stash, t)
    # Teste de X (ou Teste de X ou Y)
    def check(m):
        nome = m.group(1)
        key = SKILL_PT.get(nome)
        return f'@SkillCheck[{key}]{{Teste de {nome}}}' if key else m.group(0)
    t = re.sub(r'Teste de (Caça ao Tesouro|[A-ZÀ-Ý][a-zà-ÿ]+)', check, t)
    # dados soltos
    t = re.sub(r'(?<![\w\[/])(\d*d\d+(?:\s?[+–-]\s?\d+)?)(?![\w\]])',
               lambda m: f'[[/r {m.group(1).replace("–", "-").replace(" ", "")}]]', t)
    for k, v in keep.items():
        t = t.replace(k, v)
    return t


def para(txt):
    if not txt:
        return ''
    return ''.join(f'<p>{enrich(p)}</p>' for p in str(txt).split('\n\n') if p.strip())


def item_html(d):
    out = para(d.get('texto'))
    if d.get('opcoes'):
        out += '<ul>' + ''.join(f'<li>{enrich(o)}</li>' for o in d['opcoes']) + '</ul>'
    if d.get('texto_extra'):
        out += para(d['texto_extra'])
    ex = d.get('exemplo')
    if ex:
        if ex.get('solucao'):
            out += ('<blockquote class="eem-exemplo"><p><strong>Exemplo de Situação.</strong> '
                    f'{enrich(ex.get("cenario"))}</p><p><strong>Solução do PJ.</strong> {enrich(ex.get("solucao"))}</p></blockquote>')
        else:
            out += f'<blockquote class="eem-exemplo"><p><strong>Exemplo.</strong> {enrich(ex.get("cenario"))}</p></blockquote>'
    return out


# ------------------------------------------------- automação inferida do texto
USO_RE = [
    (r'[Dd]uas vezes por sess[ãa]o', 'sessao2'), (r'[Dd]uas vezes por [Cc]ombate', 'combate2'),
    (r'[Uu]ma vez por [Cc]ombate|[Uu]ma vez por [Cc]onflito', 'combate'), (r'[Uu]ma vez por sess[ãa]o', 'sessao'),
    (r'[Aa] cada sess[ãa]o', 'cada_sessao'), (r'[Nn]o in[íi]cio d[ae] (?:cada |uma )?sess[ãa]o', 'inicio_sessao'),
]


def inferir(txt, novo=True):
    # novo=False mantém só as regras antigas (Itens Mágicos)
    """Gera uma especificação de automação a partir do texto em português."""
    a = {}
    if not txt:
        return a
    for rx, u in USO_RE:
        if re.search(rx, txt):
            if u == 'inicio_sessao':
                a['inicio_sessao'] = True
            else:
                a['uso'] = u
            break
    m = re.search(r'Teste de (Caça ao Tesouro|[A-ZÀ-Ý][a-zà-ÿ]+)', txt)
    if m and m.group(1) in SKILL_PT:
        a['teste'] = SKILL_PT[m.group(1)]
    m = re.search(r'(?:num|em um|Em um|Num|com um) (\d+)\+', txt)
    if m and a.get('teste'):
        a['alvo_min'] = int(m.group(1))
    if 'Ação Instantânea' in txt:
        a['instantanea'] = True
    rol = []
    for m in re.finditer(r'(\d*d\d+(?:\s?[+]\s?\d+)?) de Coragem', txt):
        rol.append({'rotulo': 'Cura', 'formula': m.group(1).replace(' ', ''), 'tipo': 'cura'})
    for m in re.finditer(r'(\d*d\d+(?:\s?[+]\s?\d+)?) de Pavor', txt):
        rol.append({'rotulo': 'Pavor', 'formula': m.group(1).replace(' ', ''), 'tipo': 'pavor'})
    if rol:
        a['rolar'] = rol[:3]
    cond = {}
    for nome, sid in CONDICOES.items():
        if re.search(rf'fica(?:r|m)? {nome}|deixe (?:um alvo )?{nome}|cai {nome}', txt):
            cond[a.get('alvo_min', 6)] = sid
            break
    if cond:
        a['condicao_alvo'] = cond
    if re.search(r'Itens? Mundanos?', txt) and re.search(r'[Rr]ole|aleatório', txt):
        a['tabela'] = 'mundano'
    m = re.search(r'Profici[êe]ncia em ([A-ZÀ-Ý][\wÀ-ÿ ]+?)(?:[.,;]| e )', txt)
    if m:
        a['proficiencia'] = m.group(1).strip()
    m = novo and re.search(r'Defici[êe]ncia (?:em|para) ([A-ZÀ-Ý][\wÀ-ÿ ]+?)(?:[.,;]| quando)', txt)
    if m:
        a['deficiencia'] = m.group(1).strip()
    efs = []
    m = re.search(r'([–-]|\+)(\d+) (?:Espaços de|de) Inventário(?! adicional)' if novo else r'([–-]|\+)(\d+) Espaços de Inventário', txt)
    if m:
        efs.append({'key': 'system.inventory.max', 'type': 'add', 'value': int(m.group(2)) * (-1 if m.group(1) != '+' else 1)})
    m = re.search(r'(?:tem|ganha) ([–-]|\+)(\d+) de Coragem(?! Temporária)(?! por)' if novo else r'tem ([–-]|\+)(\d+) de Coragem', txt)
    if m:
        efs.append({'key': 'system.courage.max', 'type': 'add', 'value': int(m.group(2)) * (-1 if m.group(1) != '+' else 1)})
    if novo:
        # bônus passivos incondicionais: a frase inteira é só o bônus ("O PJ ganha +1 em Bloqueio.", "Garante +1 de Pavor.")
        ini = r'(?:^|[.!]\s+)(?:Ganhe|Garante|(?:O PJ )?(?:ganha|tem))\s+'
        for rx, key in [
            (r'(?:em|de) Bloqueio', 'system.block'),
            (r'de Coragem', 'system.courage.max'),
            (r'de Pavor', 'system.dreadMod'),
            (r'(?:de|no|em) Ataque', 'system.attack'),
            (r'em Caça ao Tesouro', 'system.treasureHunting'),
        ] + [(rf'em {pt}', f'system.skills.{en}') for en, pt in SKILLS.items() if en != 'treasurehunting']:
            if any(e['key'] == key for e in efs):
                continue
            m = re.search(ini + rf'([–-]|\+)(\d+) {rx}\.', txt)
            if m:
                efs.append({'key': key, 'type': 'add', 'value': int(m.group(2)) * (-1 if m.group(1) != '+' else 1)})
    if efs:
        a['efeitos'] = efs
    return a


# --------------------------------------------------------------- documentos
def effect(item_id, name, changes, img='icons/svg/aura.svg', key=''):
    eid = gid('eff', item_id, key or name)
    ch = []
    for c in changes:
        v = c['value']
        ch.append({'key': c['key'], 'type': c.get('type', 'add'), 'value': str(v) if not isinstance(v, str) else v,
                   'priority': None, 'phase': 'initial'})
    return {
        '_id': eid, 'name': name, 'img': img, 'type': 'base', 'system': {'changes': ch},
        'disabled': False, 'start': None, 'duration': {'value': None, 'units': 'seconds', 'expiry': None, 'expired': False},
        'description': '', 'tint': '#ffffff', 'transfer': True, 'statuses': [], 'showIcon': 1, 'folder': None,
        'sort': 0, 'flags': {}, '_stats': STATS, '_key': f'!items.effects!{item_id}.{eid}',
    }


def make_item(pack, key, typ, name, desc, system, folder, flags, auto, img=None, sort=0):
    iid = gid(pack, key)
    effects = []
    if auto:
        efs = [e for e in auto.get('efeitos', []) if e.get('value') != '@level']
        if efs:
            effects.append(effect(iid, f'{name}', efs, key='passivo'))
        profs = auto.get('proficiencia')
        if profs:
            profs = profs if isinstance(profs, list) else [profs]
            effects.append(effect(iid, f'{name}: Proficiência', [
                {'key': 'system.proficiencies', 'type': 'add', 'value': p} for p in profs], key='prof'))
        defs = auto.get('deficiencia')
        if defs:
            defs = defs if isinstance(defs, list) else [defs]
            effects.append(effect(iid, f'{name}: Deficiência', [
                {'key': 'system.deficiencies', 'type': 'add', 'value': p} for p in defs], key='def'))
    traduzido_de = NOMES_EN['itens'].get(iid)
    en = flags.get('nome_en') or traduzido_de
    if en and en != name:
        flags = {**flags, 'nome_en': en}
    fl = {MOD: {**flags, **({'auto': auto} if auto else {})}}
    if not img:
        m, _ = motivo_icone([traduzido_de] if traduzido_de else [name, flags.get('nome_en'), flags.get('nome_pt')], desc)
        img = f'modules/{MOD}/assets/icones/{m}.svg' if m else None
    doc = {
        '_id': iid, 'name': name, 'type': typ, 'img': img or IMG[typ], 'folder': folder,
        'system': {'description': desc, 'collapsed': True, **system},
        'effects': effects, 'flags': fl, 'sort': sort, 'ownership': {'default': 0}, '_stats': STATS,
        '_key': f'!items!{iid}',
    }
    return doc


def folder(pack, key, name, typ, parent=None, sort=0, color=None):
    fid = gid(pack, 'folder', key)
    return {'_id': fid, 'name': name, 'type': typ, 'folder': parent, 'sorting': 'm', 'sort': sort,
            'color': color, 'description': '', 'flags': {}, '_stats': STATS, '_key': f'!folders!{fid}'}


def uuid(pack, typ, _id):
    return f'Compendium.{MOD}.{pack}.{typ}.{_id}'


# --------------------------------------------------------------------- build
class Pack:
    def __init__(self, name):
        self.name = name
        self.docs = []

    def add(self, d):
        self.docs.append(d)
        return d

    def write(self):
        out = SRC / self.name
        shutil.rmtree(out, ignore_errors=True)
        out.mkdir(parents=True)
        seen = set()
        for d in self.docs:
            assert d['_id'] not in seen, (self.name, d['name'])
            seen.add(d['_id'])
            fn = f"{slug(d['name'])[:40]}_{d['_id']}.json"
            (out / fn).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')


def criacao_de(d):
    """Ajustes que a característica faz na Criação de Personagem (Biografia, Defeitos, Proficiências...)."""
    c = dict(d.get('criacao') or {})
    txt = d.get('texto') or ''
    m = re.search(r'Defeito(?::\s*|\s+[“"])(.+?)\.?[”"]?(?:\.|$)', txt)
    if m and 'defeito' not in c:
        c['defeito'] = m.group(1).strip().rstrip('.')
    a = d.get('auto') or {}
    if a.get('proficiencia_extra') and 'proficiencias_terra_extra' not in c:
        c['proficiencias_terra_extra'] = a['proficiencia_extra']
    return c or None


def auto_de(d):
    a = d.get('auto')
    if a is None:
        a = inferir(' '.join(filter(None, [d.get('texto'), ' '.join(d.get('opcoes') or [])])))
    return a or None


def icone_de(d):
    """Ícone escolhido à mão no yaml (campo `icone`); sem ele, sai do nome."""
    return f'modules/{MOD}/assets/icones/{d["icone"]}.svg' if d.get('icone') else None


def build_classes(P_cls, P_tab, P_jr, criacao):
    files = sorted(glob.glob(str(DADOS / 'classes' / '*.yaml')), key=lambda f: (not pathlib.Path(f).stem.startswith('basico'), f))
    fbase = P_cls.add(folder('classes', 'basico', 'Livro Básico', 'Item', sort=1))
    fpat = P_cls.add(folder('classes', 'patreon', 'Patreon', 'Item', sort=2))
    tbase = P_tab.add(folder('tabelas', 'historias', 'Histórias de Personagem', 'RollTable', sort=1))
    tcls = P_tab.add(folder('tabelas', 'classes', 'Classes', 'RollTable', sort=2))
    jfold = P_jr.add(folder('diarios', 'classes', 'Classes', 'JournalEntry', sort=1))
    for ci, f in enumerate(files):
        c = load(f)
        cid = c['id']
        c.setdefault('nome_en', NOMES_EN['classes'].get(cid))
        core = c.get('fonte') == 'Livro Básico'
        fold = P_cls.add(folder('classes', cid, c['nome'], 'Item', parent=fbase['_id'] if core else fpat['_id'], sort=ci))
        art = (f'systems/{SYS}/assets/art/{CORE_CLASS_ART[cid]}' if core else f'modules/{MOD}/assets/art/classe-{cid}.webp')
        entry = {'id': cid, 'nome': c['nome'], 'nome_en': c.get('nome_en'), 'nome_pt': c.get('nome_pt', c['nome']), 'fonte': c.get('fonte'),
                 'arte': art, 'descricao': c.get('descricao', ''), 'jogue': c.get('jogue', ''),
                 'coragem': c.get('coragem'), 'pavor': c.get('pavor'), 'beneficios': [], 'habilidades': {}, 'tabelas': {},
                 'classe_e_povo': c.get('classe_e_povo') or ('gnomes' if cid == 'gnome' else None)}
        jr_pages = []
        # benefícios
        s = 0
        for gi, g in enumerate(c.get('beneficios', [])):
            grp = {'grupo': g['grupo'], 'escolha': g.get('escolha', 1), 'intro': g.get('intro', ''), 'itens': []}
            if not g.get('itens'):
                # escolha livre (ex.: Praga do Gnomo): vira um benefício único com o texto
                it = make_item('classes', f'{cid}/perk/{slug(g["grupo"])}', 'perk', g['grupo'], para(g.get('intro')),
                               {'source': c['nome']}, fold['_id'],
                               {'tipo': 'beneficio', 'classe': cid, 'grupo': g['grupo'], 'livre': True}, None, sort=s)
                P_cls.add(it)
                s += 1
                grp['escolha'] = 'todos'
                grp['itens'].append({'id': slug(g['grupo']), 'nome': g['grupo'], 'texto': g.get('intro', ''),
                                     'uuid': uuid('classes', 'Item', it['_id']), 'livre': True, **({'criacao': g['criacao']} if g.get('criacao') else {})})
            for b in g.get('itens', []):
                a = auto_de(b)
                desc = (f'<p><em>{html.escape(g["grupo"])}</em></p>' if g['grupo'] else '') + item_html(b)
                if b.get('nome_en') and not core:
                    NOMES_EN['itens'][gid('classes', f'{cid}/perk/{b["id"]}')] = b['nome_en']
                it = make_item('classes', f'{cid}/perk/{b["id"]}', 'perk', b['nome'], desc, {'source': c['nome']},
                               fold['_id'], {'tipo': 'beneficio', 'classe': cid, 'grupo': g['grupo']}, a, img=icone_de(b), sort=s)
                P_cls.add(it)
                s += 1
                grp['itens'].append({'id': b['id'], 'nome': b['nome'], 'texto': b.get('texto', ''),
                                     'opcoes': b.get('opcoes'), 'uuid': uuid('classes', 'Item', it['_id']), **({'criacao': criacao_de(b)} if criacao_de(b) else {})})
            entry['beneficios'].append(grp)
        # habilidades
        for lv in sorted(int(x) for x in c['habilidades']):
            entry['habilidades'][lv] = []
            for h in c['habilidades'][lv] if lv in c['habilidades'] else c['habilidades'][str(lv)]:
                a = auto_de(h)
                if h.get('nome_en') and not core:
                    NOMES_EN['itens'][gid('classes', f'{cid}/ab/{h["id"]}')] = h['nome_en']
                it = make_item('classes', f'{cid}/ab/{h["id"]}', 'ability', h['nome'], item_html(h),
                               {'level': lv, 'source': c['nome'], 'class': ''}, fold['_id'],
                               {'tipo': 'habilidade', 'classe': cid, 'nivel': lv, 'nome_pt': h.get('nome_pt')}, a, img=icone_de(h),
                               sort=100 + lv * 10 + len(entry['habilidades'][lv]))
                P_cls.add(it)
                entry['habilidades'][lv].append({'id': h['id'], 'nome': h['nome'], 'nome_pt': h.get('nome_pt'), 'nome_en': it['flags'][MOD].get('nome_en'),
                                                 'texto': h.get('texto', ''), 'uuid': uuid('classes', 'Item', it['_id']), **({'criacao': criacao_de(h)} if criacao_de(h) else {})})
        # tabelas de história
        hist = c.get('historia') or {}
        tf = hist and P_tab.add(folder('tabelas', f'hist/{cid}', c['nome'], 'RollTable', parent=tbase['_id'], sort=ci))
        for k, rot in (('biografia', 'Biografia'), ('ideais', 'Ideais'), ('defeitos', 'Defeitos'),
                       ('missoes', 'Missão Pessoal'), ('relacionamentos', 'Relacionamentos')):
            if hist.get(k):
                t = rolltable('tabelas', f'hist/{cid}/{k}', f'{c["nome"]}: {rot}', hist[k], tf['_id'],
                              desc=hist.get('biografia_pergunta', '') if k == 'biografia' else '')
                P_tab.add(t)
                entry['tabelas'][k] = uuid('tabelas', 'RollTable', t['_id'])
        entry['historia'] = hist
        # tabelas extras da classe (runas etc.)
        for ti, tb in enumerate(c.get('tabelas', []) or []):
            tnome = tb['nome'] if tb['nome'].startswith(c['nome']) else f'{c["nome"]}: {tb["nome"]}'
            t = rolltable('tabelas', f'cls/{cid}/{tb["id"]}', tnome, tb['itens'], tcls['_id'],
                          formula=tb.get('formula'), sort=ti)
            P_tab.add(t)
            entry['tabelas'][tb['id']] = uuid('tabelas', 'RollTable', t['_id'])
        # povo embutido (Unicórnio)
        if c.get('povo'):
            entry['povo'] = c['povo']
        # diário
        jid = gid('diarios', f'classe/{cid}')
        pages = []
        intro = f'<img src="{art}" style="float:right;max-width:40%;border:none">' + para(c.get('descricao')) + para(c.get('jogue'))
        if c.get('dupla'):
            intro += ('<p><strong>Classe Dupla.</strong> Combine com outra Classe, a principal: o PJ usa a Coragem, o Pavor e um '
                      'conjunto de Benefícios dela. Em cada Nível, a Habilidade daqui substitui uma das duas Habilidades da Classe principal.</p>')
        else:
            intro += f'<p><strong>Coragem:</strong> {c["coragem"]["base"]}+Tino &nbsp; <strong>Pavor:</strong> 1{c["pavor"]}</p>'
        intro += (f'<p><em>Fonte: {html.escape(c.get("fonte") or "")}</em></p>')
        pages.append(jpage(jid, 'visao', 'Visão geral', intro, 0))
        bh = ''
        for g in entry['beneficios']:
            bh += f'<h2>{html.escape(g["grupo"])}</h2>' + para(g.get('intro'))
            for b in g['itens']:
                bh += f'<p>@DisplayPerk[{b["uuid"]}]{{{b["nome"]}}}</p>'
        pages.append(jpage(jid, 'beneficios', 'Benefícios', bh, 1))
        hh = ''
        for lv, hs in entry['habilidades'].items():
            hh += f'<h2>Nível {lv}</h2>' + ''.join(f'<p>@DisplayAbility[{h["uuid"]}]{{{h["nome"]}}}</p>' for h in hs)
        if c.get('regras_extra'):
            pages.append(jpage(jid, 'regras', 'Regras extras', c['regras_extra'], 3))
        pages.append(jpage(jid, 'habilidades', 'Habilidades', hh, 2))
        sh = ''
        for k, rot in (('biografia', 'Biografia'), ('ideais', 'Ideais'), ('defeitos', 'Defeitos'),
                       ('missoes', 'Missão Pessoal'), ('relacionamentos', 'Relacionamentos')):
            if k in entry['tabelas']:
                sh += f'<h2>{rot}</h2><p>@DisplayTable[{entry["tabelas"][k]}]</p>'
        if hist.get('aliado'):
            sh += f'<p><strong>Aliado:</strong> {enrich(hist["aliado"])}</p><p><strong>Rival:</strong> {enrich(hist.get("rival"))}</p>'
        if sh:
            pages.append(jpage(jid, 'historia', 'História', sh, 4))
        extra_t = [k for k in entry['tabelas'] if k not in ('biografia', 'ideais', 'defeitos', 'missoes', 'relacionamentos')]
        if extra_t:
            pages.append(jpage(jid, 'tabelas', 'Tabelas', ''.join(f'<p>@DisplayTable[{entry["tabelas"][k]}]</p>' for k in extra_t), 5))
        P_jr.add(journal(jid, c['nome'], pages, jfold['_id'], ci))
        entry['diario'] = uuid('diarios', 'JournalEntry', jid)
        criacao['classes_duplas' if c.get('dupla') else 'classes'].append(entry)


def rolltable(pack, key, name, rows, fold, formula=None, desc='', sort=0):
    tid = gid(pack, key)
    results = []
    n = 0
    for i, r in enumerate(rows):
        if isinstance(r, dict):
            lo, hi = r.get('faixa', [n + 1, n + 1])
            nome = r.get('nome')
            txt = r.get('texto', '')
            extra = ''
            if r.get('raridade'):
                extra += f' <em>({r["raridade"]})</em>'
            if r.get('componentes'):
                extra += '<br><small>' + ' · '.join(html.escape(x) for x in r['componentes']) + '</small>'
            desc_r = (f'<strong>{html.escape(nome)}</strong>{extra}: ' if nome else '') + enrich(txt)
        else:
            lo = hi = n + 1
            desc_r = enrich(r)
            nome = None
        n = hi
        rid = gid(pack, key, 'r', i)
        results.append({'_id': rid, 'type': 'text', 'name': nome or '', 'img': 'icons/svg/d20-black.svg',
                        'description': desc_r, 'weight': 1, 'range': [lo, hi], 'drawn': False, 'flags': {},
                        '_key': f'!tables.results!{tid}.{rid}'})
    return {'_id': tid, 'name': name, 'img': 'icons/svg/d20-grey.svg', 'description': para(desc),
            'results': results, 'formula': formula or f'1d{n}', 'replacement': True, 'displayRoll': True,
            'folder': fold, 'sort': sort, 'ownership': {'default': 0}, 'flags': {}, '_stats': STATS,
            '_key': f'!tables!{tid}'}


def jpage(jid, key, name, content, sort):
    pid = gid('page', jid, key)
    return {'_id': pid, 'name': name, 'type': 'text', 'title': {'show': True, 'level': 1},
            'text': {'format': 1, 'content': content}, 'sort': sort * 100000, 'ownership': {'default': -1},
            'flags': {}, '_stats': STATS, '_key': f'!journal.pages!{jid}.{pid}', 'system': {},
            'image': {}, 'video': {'controls': True, 'volume': 0.5}, 'src': None, 'category': None}


def journal(jid, name, pages, fold, sort=0):
    return {'_id': jid, 'name': name, 'pages': pages, 'folder': fold, 'sort': sort, 'ownership': {'default': 0},
            'flags': {}, '_stats': STATS, '_key': f'!journal!{jid}', 'categories': []}


def build_povos(P_pov, P_jr, criacao):
    jfold = P_jr.add(folder('diarios', 'povos', 'Povos', 'JournalEntry', sort=2))
    grupos = [('basico', 'Livro Básico', ['basico.yaml']), ('patreon', 'Patreon', ['patreon-1.yaml', 'patreon-2.yaml', 'patreon-3.yaml'])]
    for gi, (gk, gn, fs) in enumerate(grupos):
        fpar = P_pov.add(folder('povos', gk, gn, 'Item', sort=gi))
        povos = [p for f in fs for p in load(DADOS / 'povos' / f)]
        povos.sort(key=lambda p: p['nome'])
        jid = gid('diarios', f'povos/{gk}')
        pages = []
        for pi, p in enumerate(povos):
            criacao['povos'].append(povo_entry(P_pov, p, fpar['_id'], pi, gk))
            e = criacao['povos'][-1]
            pages.append(jpage(jid, p['id'], p['nome'], povo_html(e), pi))
        P_jr.add(journal(jid, f'Povos ({gn})', pages, jfold['_id'], gi))
    # Unicórnio (classe e povo)
    for c in criacao['classes']:
        if c.get('povo'):
            p = dict(c['povo'])
            p.setdefault('id', c['classe_e_povo'])
            p.setdefault('nome', 'Unicórnios')
            fpar = gid('povos', 'folder', 'patreon')
            e = povo_entry(P_pov, p, fpar, 99, 'patreon')
            if not (ROOT / 'assets' / 'art' / f'povo-{e["id"]}.webp').exists():
                e['arte'] = c['arte']  # sem arte própria de povo: usa a da classe (não a do boggle)
            e['so_classe'] = c['id']
            criacao['povos'].append(e)
            c['classe_e_povo'] = e['id']
            del c['povo']


def povo_entry(P_pov, p, parent, sort, grupo):
    pid = p['id']
    if grupo != 'basico':
        p.setdefault('nome_en', NOMES_EN['povos'].get(pid))
    fold = P_pov.add(folder('povos', pid, p['nome'], 'Item', parent=parent, sort=sort))
    if grupo == 'basico':
        art = f'systems/{SYS}/assets/art/folk/{CORE_FOLK_ART.get(pid, "human")}.webp'
    else:
        f = ROOT / 'assets' / 'art' / f'povo-{pid}.webp'
        art = f'modules/{MOD}/assets/art/povo-{pid}.webp' if f.exists() else f'systems/{SYS}/assets/art/folk/boggle.webp'
    e = {'id': pid, 'nome': p['nome'], 'nome_en': p.get('nome_en'), 'nome_pt': p.get('nome_pt', p['nome']), 'grupo': grupo, 'arte': art,
         'descricao': p.get('descricao', ''), 'nomes': p.get('nomes', ''), 'tamanho': p.get('tamanho', []),
         'pericias': p.get('pericias', {}), 'terras_natais': p.get('terras_natais', []), 'beneficios': [],
         'peculiaridades': [], 'extra': p.get('extra'), 'equipamento_extra': p.get('equipamento_extra'),
         'proficiencias': p.get('proficiencias'), 'xp_inicial': p.get('xp_inicial') or p.get('xp'),
         'texto_terra': p.get('texto_terra_natal') or p.get('terra_natal_texto')}
    for kind, typ in (('beneficios', 'perk'), ('peculiaridades', 'quirk')):
        for i, b in enumerate(p.get(kind, [])):
            a = auto_de(b)
            tipo = b.get('tipo', '')
            desc = item_html(b)
            if b.get('escolhas'):
                desc += '<ul>' + ''.join(f'<li>{enrich(x if isinstance(x, str) else x.get("nome", "") + ": " + x.get("texto", ""))}</li>' for x in b['escolhas']) + '</ul>'
            it = make_item('povos', f'{pid}/{kind}/{b["id"]}', typ, b['nome'], desc, {'source': tipo or p['nome']},
                           fold['_id'], {'tipo': 'beneficio_povo' if typ == 'perk' else 'peculiaridade', 'povo': pid,
                                         'nome_pt': b.get('nome_pt')}, a, sort=i)
            P_pov.add(it)
            e[kind].append({'id': b['id'], 'nome': b['nome'], 'nome_pt': b.get('nome_pt'), 'tipo': tipo,
                            'texto': b.get('texto', ''), 'uuid': uuid('povos', 'Item', it['_id']), **({'criacao': criacao_de(b)} if criacao_de(b) else {})})
    return e


def povo_html(e):
    pt = {'tiny': 'Minúsculo', 'small': 'Pequeno', 'medium': 'Médio', 'big': 'Grande'}
    h = f'<img src="{e["arte"]}" style="float:right;max-width:35%;border:none">' + para(e['descricao'])
    if e['nomes']:
        h += f'<p><strong>Exemplos de nomes:</strong> {html.escape(e["nomes"])}</p>'
    h += f'<p><strong>Tamanho:</strong> {", ".join(pt.get(x, x) for x in e["tamanho"])}</p>'
    per = e['pericias']
    if per:
        h += ('<p><strong>Perícias:</strong> ' + ', '.join('+1 ' + SKILLS[s] for s in per.get('bonus', [])) + ' (escolha uma); '
              + ', '.join('–1 ' + SKILLS[s] for s in per.get('penalidade', [])) + ' (escolha uma)</p>')
    if e['terras_natais']:
        h += f'<p><strong>Terras Natais:</strong> {", ".join(e["terras_natais"])}</p>'
    h += '<h2>Benefícios</h2>' + ''.join(f'<p>@DisplayPerk[{b["uuid"]}]{{{b["nome"]}}}</p>' for b in e['beneficios'])
    h += '<h2>Peculiaridades</h2>' + ''.join(f'<p>@DisplayPerk[{b["uuid"]}]{{{b["nome"]}}}</p>' for b in e['peculiaridades'])
    return h


def build_terras(P_jr, criacao):
    jfold = gid('diarios', 'folder', 'povos')
    terras = load(DADOS / 'terras-natais-basico.yaml')['terras_natais']
    nov = load(DADOS / 'terras-natais-patreon.yaml')['terras_natais_novas']
    # liga equipamento pelo nome em português aos itens do sistema quando houver
    por_nome = {}
    for t in terras:
        for e in t['equipamento']:
            if e.get('uuid'):
                por_nome[e['nome'].lower()] = e['uuid']
    for t in nov:
        eqs = []
        for e in t.get('equipamento', []):
            m = re.match(r'(.*?)\s*\((\d+)\)\s*$', e) if isinstance(e, str) else None
            nome = (m.group(1) if m else e).strip()
            esp = int(m.group(2)) if m else None
            it = {'nome': nome, 'espacos': esp}
            u = por_nome.get(nome.lower())
            if u:
                it['uuid'] = u
            eqs.append(it)
        t['equipamento'] = eqs
        t.setdefault('nome_pt', t['nome'])
        t['fonte'] = 'Patreon'
    todas = terras + nov
    # Thalatos vem do povo Unicórnio
    for c in criacao['povos']:
        if c.get('so_classe') == 'unicorn':
            todas.append({'id': 'thalatos', 'nome': 'Thalatos', 'nome_pt': 'Thalatos', 'descricao': c.get('texto_terra') or '',
                          'proficiencias': c.get('proficiencias') or [], 'equipamento': [], 'fonte': 'Patreon',
                          'sem_equipamento': True})
            c['terras_natais'] = ['Thalatos']
    criacao['terras'] = todas
    jid = gid('diarios', 'terras')
    pages = []
    for i, t in enumerate(todas):
        d = t.get('descricao') or ''
        h = d if d.lstrip().startswith('<') else para(d)
        if t.get('sem_equipamento'):
            h += '<p>Unicórnios não começam com equipamento. Em vez disso, ganham 4 XP para aumentar Perícias (gastos antes de jogar).</p>'
        h += f'<p><strong>Proficiências:</strong> {", ".join(t.get("proficiencias", []))}</p>'
        if t.get('equipamento'):
            h += '<h3>Equipamento</h3><ul>' + ''.join(
                f'<li>{"@UUID[" + e["uuid"] + "]{" + e["nome"] + "}" if e.get("uuid") else html.escape(e["nome"])}'
                f'{" (" + str(e["espacos"]) + ")" if e.get("espacos") is not None else ""}</li>' for e in t['equipamento']) + '</ul>'
        pages.append(jpage(jid, t['id'], t['nome'], h, i))
    return journal(jid, 'Terras Natais', pages, jfold, 9)


def build_profissoes(P_prof, P_jr, criacao):
    regras = (DADOS / 'profissoes' / 'regras.html')
    profs = [p for f in sorted(glob.glob(str(DADOS / 'profissoes' / 'profissoes-*.yaml'))) for p in load(f)]
    jid = gid('diarios', 'profissoes')
    pages = []
    if regras.exists():
        pages.append(jpage(jid, 'regras', 'Regras de Profissões', regras.read_text(encoding='utf-8'), 0))
    for pi, p in enumerate(profs):
        fold = P_prof.add(folder('profissoes', p['id'], p['nome'], 'Item', sort=pi))
        e = {'id': p['id'], 'nome': p['nome'], 'graus': []}
        h = para(p.get('descricao'))
        for gi, g in enumerate(p['graus']):
            a = auto_de(g)
            it = make_item('profissoes', f'{p["id"]}/{g["id"]}', 'ability', g['nome'], item_html(g),
                           {'level': None, 'source': f'{p["nome"]} (Profissão {gi + 1})', 'class': ''}, fold['_id'],
                           {'tipo': 'profissao', 'profissao': p['id'], 'grau': gi + 1}, a, sort=gi)
            P_prof.add(it)
            e['graus'].append({'id': g['id'], 'nome': g['nome'], 'texto': g.get('texto', ''),
                               'uuid': uuid('profissoes', 'Item', it['_id'])})
            h += f'<h2>Grau {gi + 1}</h2><p>@DisplayAbility[{e["graus"][-1]["uuid"]}]{{{g["nome"]}}}</p>'
        pages.append(jpage(jid, p['id'], p['nome'], h, pi + 1))
        criacao['profissoes'].append(e)
    jf = gid('diarios', 'folder', 'classes')
    P_jr.add(journal(jid, 'Profissões', pages, jf, 50))


def build_tabelas(P_tab, criacao):
    fold = P_tab.add(folder('tabelas', 'gerais', 'Gerais', 'RollTable', sort=0))
    for i, f in enumerate(sorted(glob.glob(str(DADOS / 'tabelas' / '*.yaml')))):
        t = load(f)
        tb = rolltable('tabelas', f'geral/{t["id"]}', t['nome'], t['itens'], fold['_id'], formula=t.get('formula'),
                       desc=t.get('descricao', ''), sort=i)
        P_tab.add(tb)
        criacao['tabelas'][t['id']] = uuid('tabelas', 'RollTable', tb['_id'])


# ----------------------------------------------------------- texto com listas
COND_CAPS = {k.upper(): v for k, v in CONDICOES.items()}
COND_CAPS['PAVOR CONTÍNUO'] = 'ongoingDread'
COND_RE = re.compile(r'(?<![\wÀ-ÿ])(' + '|'.join(sorted(map(re.escape, COND_CAPS), key=len, reverse=True)) + r')(?![\wÀ-ÿ])')


def cond_links(h):
    return COND_RE.sub(lambda m: f'<a class="eem-cond" data-eem-condicao="{COND_CAPS[m.group(1)]}" '
                       f'data-tooltip="Aplicar nos alvos (Shift: remover)"><i class="fas fa-bolt"></i> {m.group(1)}</a>', h)


ATORES = {}   # nome do adversário -> uuid (preenchido por build_adversarios)


def inline(x):
    x = enrich(x)
    x = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', x)
    x = re.sub(r'(?<![\w*])\*([^*\n]+)\*(?![\w*])', r'<em>\1</em>', x)

    def ator(m):
        nome, rot = m.group(1), m.group(2) or m.group(1)
        u = ATORES.get(nome.lower())
        return f'@UUID[{u}]{{{rot}}}' if u else f'<strong>{rot}</strong>'
    x = re.sub(r'\{\{([^}|]+)(?:\|([^}]+))?\}\}', ator, x)
    return cond_links(x)


class Md:
    """Markdown simples para diários: #/##/### títulos, listas aninhadas (- com 2 espaços por nível),
    tabelas com |, citações com >, e blocos de tabela rolável:
        ::: tabela Nome da Tabela | 1d6
        - resultado 1
        - [2-3] resultado de faixa
        :::
    Cada bloco ::: vira uma RollTable (via self.tabela) e um link no texto."""

    def __init__(self, tabela=None):
        self.tabela = tabela   # fn(nome, formula, linhas) -> uuid

    def render(self, txt):
        if not txt:
            return ''
        linhas = str(txt).replace('\r', '').split('\n')
        out, par, lst, tab, quote = [], [], [], [], []
        i = 0

        def flush_par():
            if par:
                out.append(f'<p>{inline(" ".join(par))}</p>')
                par.clear()

        def flush_lst():
            if not lst:
                return
            html_, pilha = '', []
            for nivel, item in lst:
                while len(pilha) > nivel + 1:
                    html_ += '</li></ul>'
                    pilha.pop()
                if len(pilha) == nivel + 1:
                    html_ += '</li>'
                while len(pilha) < nivel + 1:
                    html_ += '<ul>'
                    pilha.append(1)
                html_ += f'<li>{inline(item)}'
            html_ += '</li></ul>' * len(pilha)
            out.append(html_.replace('<ul></li>', '<ul>'))
            lst.clear()

        def flush_tab():
            if not tab:
                return
            rows = [[c.strip() for c in r.strip().strip('|').split('|')] for r in tab if not re.match(r'^\|?\s*:?-{2,}', r.strip())]
            h = '<table class="eem-tabela"><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in rows[0]) + '</tr></thead><tbody>'
            h += ''.join('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>' for r in rows[1:]) + '</tbody></table>'
            out.append(h)
            tab.clear()

        def flush_quote():
            if quote:
                out.append('<blockquote>' + Md(self.tabela).render('\n'.join(quote)) + '</blockquote>')
                quote.clear()

        def flush():
            flush_par(); flush_lst(); flush_tab(); flush_quote()

        while i < len(linhas):
            l = linhas[i]
            st = l.strip()
            mi = re.match(r'^!\[([^\]]*)\]\(([^)]+)\)$', st)
            if mi:
                flush()
                src = mi.group(2) if mi.group(2).startswith('modules/') else f'modules/eem-patreon/assets/{mi.group(2)}'
                out.append(f'<p class="eem-mapa"><img src="{src}" alt="{mi.group(1)}" style="max-width:100%;border:none"></p>')
                i += 1
                continue
            m = re.match(r'^:::\s*tabela\s+(.+?)(?:\s*\|\s*(\S+))?\s*$', st)
            if m:
                flush()
                nome, formula = m.group(1).strip(), m.group(2)
                itens = []
                i += 1
                while i < len(linhas) and linhas[i].strip() != ':::':
                    x = linhas[i].strip()
                    if x.startswith('- '):
                        itens.append(x[2:])
                    elif x and itens:
                        itens[-1] += ' ' + x
                    i += 1
                rows, n = [], 0
                for it in itens:
                    mm = re.match(r'^\[(\d+)(?:[-–](\d+))?\]\s*(.*)$', it)
                    if mm:
                        lo = int(mm.group(1)); hi = int(mm.group(2) or lo); it = mm.group(3)
                    else:
                        lo = hi = n + 1
                    n = hi
                    rows.append((lo, hi, it))
                formula = formula or f'1d{n}'
                u = self.tabela(nome, formula, rows) if self.tabela else None
                cab = f'<p class="eem-rolavel"><strong>{html.escape(nome)}</strong> ({formula})'
                cab += f' @UUID[{u}]{{Rolar}}</p>' if u else '</p>'
                corpo = '<table class="eem-tabela"><tbody>' + ''.join(
                    f'<tr><td class="eem-faixa">{lo if lo == hi else f"{lo}–{hi}"}</td><td>{inline(t)}</td></tr>' for lo, hi, t in rows) + '</tbody></table>'
                out.append(cab + corpo)
                i += 1
                continue
            if not st:
                flush_par(); flush_tab(); flush_quote()
                # lista continua depois de linha em branco só se a próxima for item
                j = i + 1
                if not (j < len(linhas) and re.match(r'^\s*- ', linhas[j])):
                    flush_lst()
                i += 1
                continue
            mh = re.match(r'^(#{1,4})\s+(.*)$', st)
            if mh:
                flush()
                n = min(len(mh.group(1)) + 1, 5)
                out.append(f'<h{n}>{inline(mh.group(2))}</h{n}>')
            elif st.startswith('|'):
                flush_par(); flush_lst(); flush_quote()
                tab.append(st)
            elif st.startswith('>'):
                flush_par(); flush_lst(); flush_tab()
                quote.append(st[1:].lstrip())
            elif re.match(r'^\s*- ', l):
                flush_par(); flush_tab(); flush_quote()
                ind = len(l) - len(l.lstrip())
                lst.append([ind // 2, l.lstrip()[2:]])
            elif lst and l.startswith(' '):
                lst[-1][1] += ' ' + st
            else:
                flush_lst(); flush_tab(); flush_quote()
                par.append(st)
            i += 1
        flush()
        return ''.join(out)


def md(txt):
    return Md().render(txt)


# ---------------------------------------------------------------- adversários
CLASSE_ADV = {'G': ('goon', 'Cp'), 'B': ('bruiser', 'B'), 'C': ('champion', 'Cm')}
CORAGEM_ADV = {'goon': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'bruiser': [0, 4, 7, 11, 14, 18, 21, 26, 28, 32, 35],
               'champion': [0, 7, 13, 20, 26, 33, 39, 46, 52, 59, 65]}
BRIO_ADV = {'goon': -2, 'bruiser': 0, 'champion': 2}
TIPO_ADV = {'creature': 'Criatura', 'critter': 'Bicho', 'creeper': 'Rastejante'}
TAM_TOKEN = [('Enorme', 3), ('Grande', 2), ('Minúsculo', 0.5), ('Pequeno', 1), ('Médio', 1)]


def build_adversarios(P_adv, criacao):
    criacao['adversarios'] = []
    for n, f in enumerate(sorted(glob.glob(str(DADOS / 'adversarios' / '*.yaml')))):
        dados = load(f)
        fold = P_adv.add(folder('adversarios', NOMES_EN['pastas'].get(dados['pasta'], dados['pasta']), dados['pasta'], 'Actor', sort=n))
        for i, a in enumerate(dados['adversarios']):
            nome_en = a.get('nome_en') or NOMES_EN['adversarios'].get(a['nome'])
            aid = gid('adversarios', nome_en or a['nome'])
            cls_src = a.get('classes') or []
            cls = ''
            if cls_src:
                cls = 'bruiser' if 'B' in cls_src else CLASSE_ADV[cls_src[0]][0]
            nivel = str(a.get('nivel', ''))
            lvmin = int(re.match(r'\d+', nivel).group()) if re.match(r'\d+', nivel) else 1
            coragem = a.get('coragem') or (CORAGEM_ADV[cls][lvmin] if cls else 0)
            dm = re.match(r'\s*\d*d(\d+)\s*([+-]\s*\d+)?', a.get('pavor', ''))
            pal = a.get('palavras') or []
            tam = 1
            primeiro = re.split(r'[/,]', pal[0])[0] if pal else ''
            for k, v in TAM_TOKEN:
                if k in primeiro:
                    tam = v
                    break
            siglas = ', '.join(CLASSE_ADV[c][1] for c in cls_src)
            h = [f'<p class="eem-fonte"><em>{html.escape(dados["fonte"])}</em> · {TIPO_ADV[a["tipo"]]}'
                 + (f' · <strong>Nível</strong> {html.escape(nivel)}' if nivel else '')
                 + (f' · <strong>Classes</strong> {siglas}' if siglas else '') + '</p>']
            if a.get('subtitulo'):
                h.append(f'<p><strong>{html.escape(a["subtitulo"])}</strong></p>')
            h.append(md(a.get('descricao')))
            if a.get('nomes'):
                h.append(f'<p><strong>Nomes:</strong> {html.escape(a["nomes"])}</p>')
            if a.get('habilidades'):
                h.append('<h3>Habilidades</h3>')
                for hab in a['habilidades']:
                    txt = md(hab['texto'])
                    txt = txt.replace('<p>', f'<p><strong class="ability">{html.escape(hab["nome"])}</strong> ', 1) if txt.startswith('<p>') else f'<p><strong class="ability">{html.escape(hab["nome"])}</strong></p>' + txt
                    h.append(txt)
            for chave, titulo in (('vulnerabilidades', 'Vulnerabilidades'), ('social', 'Social'), ('combate', 'Combate'),
                                  ('derrota', 'Derrota'), ('vitoria', 'Vitória'), ('criacao', 'Criação'),
                                  ('domesticar', 'Domesticar')):
                if a.get(chave):
                    h.append(f'<h3>{titulo}</h3>' + md(a[chave]))
            for sec in a.get('secoes') or []:
                h.append(f'<h3>{html.escape(sec["titulo"])}</h3>' + md(sec['texto']))
            parley = a.get('negociar') or a.get('domar') or ''
            actor = {
                '_id': aid, 'name': a['nome'], 'type': 'adversary',
                'img': f'systems/{SYS}/assets/tokens/adversary.webp', 'folder': fold['_id'],
                'system': {
                    'actions': a.get('acoes', 1), 'attack': max(0, a.get('ataque', 0)), 'block': a.get('bloqueio', 0),
                    'class': cls, 'courage': {'max': coragem, 'value': coragem},
                    'defense': max(-3, a.get('defesa', 0)), 'description': ''.join(h),
                    'dread': a.get('pavor', ''), 'dreadDie': f'd{dm.group(1)}' if dm else 'd4',
                    'dreadMod': int(dm.group(2).replace(' ', '')) if dm and dm.group(2) else 0,
                    'keywords': pal, 'level': lvmin, 'parley': parley if a['tipo'] != 'creeper' else '',
                    'type': a['tipo'], 'skills': {'mettle': a.get('brio', BRIO_ADV.get(cls, 0))},
                },
                'prototypeToken': {
                    'name': a['nome'], 'displayName': 20, 'actorLink': False,
                    'disposition': a.get('disposicao', -1), 'width': tam, 'height': tam,
                    'texture': {'src': f'systems/{SYS}/assets/tokens/adversary.webp', 'scaleX': 1, 'scaleY': 1, 'fit': 'contain'},
                    'ring': {'enabled': False}, 'bar1': {'attribute': 'courage'}, 'displayBars': 20, 'lockRotation': True,
                },
                'items': [], 'effects': [], 'sort': i, 'ownership': {'default': 0},
                'flags': {MOD: {'fonte': dados['fonte'], **({'nome_en': nome_en} if nome_en else {}), 'nivel': nivel, 'classes': cls_src,
                                'auto': [{k: v for k, v in hab.items() if k in ('nome', 'teste', 'condicoes', 'rolagem')}
                                         for hab in a.get('habilidades') or [] if any(k in hab for k in ('teste', 'condicoes', 'rolagem'))]}},
                '_stats': STATS, '_key': f'!actors!{aid}',
            }
            P_adv.add(actor)
            ATORES[a['nome'].lower()] = uuid('adversarios', 'Actor', aid)
            criacao['adversarios'].append({'nome': a['nome'], 'uuid': uuid('adversarios', 'Actor', aid), 'fonte': dados['fonte']})


# ------------------------------------------------- diários escritos em Markdown
def build_diarios_md(P_jr, P_tab, criacao):
    """dados/diarios/<pasta>/_diario.yaml + NN-*.md -> um JournalEntry por pasta, uma página por arquivo.
    Blocos '::: tabela' viram RollTables na pasta de tabelas do diário."""
    criacao.setdefault('diarios', [])
    raiz = P_jr.add(folder('diarios', 'aventuras', 'Cenários e Aventuras', 'JournalEntry', sort=5))
    traiz = P_tab.add(folder('tabelas', 'aventuras', 'Cenários e Aventuras', 'RollTable', sort=5))
    for n, d in enumerate(sorted(glob.glob(str(DADOS / 'diarios' / '*' / '_diario.yaml')))):
        base = pathlib.Path(d).parent
        meta = load(d)
        jid = gid('diarios', 'md', base.name)
        tfold = P_tab.add(folder('tabelas', f'md/{base.name}', meta['nome'], 'RollTable', parent=traiz['_id'], sort=n))
        cont = [0]

        def tabela(nome, formula, rows, _b=base.name, _f=tfold['_id']):
            cont[0] += 1
            chave = NOMES_EN['tabelas'].get(f'{_b}/{nome}', nome)  # a chave interna não muda com a tradução
            key = f'md/{_b}/{chave}'
            linhas = [{'faixa': [lo, hi], 'texto': t} for lo, hi, t in rows]
            tb = rolltable('tabelas', key, nome, linhas, _f, formula=formula, sort=cont[0])
            for r, (_, _, t) in zip(tb['results'], rows):
                r['description'] = inline(t)
            P_tab.add(tb)
            criacao['tabelas'][f'{_b}/{chave}'] = uuid('tabelas', 'RollTable', tb['_id'])
            return uuid('tabelas', 'RollTable', tb['_id'])
        r = Md(tabela)
        pages = []
        for i, f in enumerate(sorted(base.glob('*.md'))):
            txt = f.read_text(encoding='utf-8')
            m = re.match(r'^#\s+(.+)\n', txt)
            nome = m.group(1).strip() if m else f.stem
            corpo = txt[m.end():] if m else txt
            pages.append(jpage(jid, f.stem, nome, r.render(corpo), i))
        P_jr.add(journal(jid, meta['nome'], pages, raiz['_id'], n))
        criacao['diarios'].append({'nome': meta['nome'], 'uuid': uuid('diarios', 'JournalEntry', jid)})
    criacao['ferramentas'] = [
        {'acao': 'gerarCovil', 'nome': 'Gerar Covil', 'icone': 'fa-dungeon'},
        {'acao': 'pungeonSala', 'nome': 'Trocadilmorra: Nova Sala', 'icone': 'fa-door-open'},
        {'acao': 'pungeonChave', 'nome': 'Trocadilmorra: Chaves', 'icone': 'fa-key'},
        {'acao': 'itensMagicos', 'nome': 'Sortear Item Mágico', 'icone': 'fa-gem'},
    ] + [{'acao': 'abrirDiario', 'nome': d['nome'], 'icone': 'fa-book-open', 'uuid': d['uuid']}
         for d in criacao['diarios'] if d['nome'] in ('A Busca da Trocadilmorra', 'Gerador de Covis')]


CENAS = [
    ('underlands', 'Subterras: mapa hexagonal', 'underlands.webp', 3000, 2588),
    ('underlands-sem-fungal', 'Subterras: mapa hexagonal (versão sem a Selva Fungal)', 'underlands-sem-fungal.webp', 3000, 2588),
    ('peregrine-shipwreck', 'O Naufrágio do Peregrino', 'peregrine-shipwreck.webp', 3300, 2550),
    ('raldars-reliquary', 'Relicário de Raldar', 'raldars-reliquary.webp', 2550, 3300),
    ('undertower-fallen-fang', 'Subtorre da Presa Caída', 'undertower-fallen-fang.webp', 2550, 3300),
]


def build_cenas(P_cen):
    for i, (k, nome, arq, w, h) in enumerate(CENAS):
        sid = gid('cenas', k)
        src = f'modules/{MOD}/assets/mapas/{arq}'
        # Foundry 14: a imagem de fundo fica no Nível (scene.levels), não mais em scene.background.
        # O compile-packs.mjs grava cada Nível como subdocumento (!scenes.levels!<cena>.<nível>).
        nivel = {'_id': 'defaultLevel0000', 'name': nome,
                 'background': {'color': '#999999', 'src': src, 'tint': '#ffffff', 'alphaThreshold': 0.75},
                 'elevation': {'top': 4, 'bottom': 0}, 'foreground': {'src': None, 'tint': '#ffffff', 'alphaThreshold': 0.75},
                 'fog': {'src': None, 'tint': '#ffffff'},
                 'textures': {'anchorX': 0.5, 'anchorY': 0.5, 'offsetX': 0, 'offsetY': 0, 'fit': 'fill', 'scaleX': 1, 'scaleY': 1, 'rotation': 0},
                 'visibility': {'levels': []}, 'sort': 0, 'flags': {}}
        P_cen.add({'_id': sid, 'name': nome, 'active': False, 'navigation': False, 'navOrder': i,
                   'levels': [nivel], 'initialLevel': nivel['_id'],
                   'background': {'src': src}, 'width': w, 'height': h, 'padding': 0.05,
                   'grid': {'type': 0, 'size': 100}, 'tokenVision': False, 'fog': {'exploration': False},
                   'thumb': src, 'folder': None, 'sort': i, 'ownership': {'default': 0}, 'flags': {},
                   '_stats': STATS, '_key': f'!scenes!{sid}'})


MACROS = [
    ('painel', 'Ferramentas do Mestre (Eem)', 'icons/sundries/books/book-red-exclamation.webp', 'EemPatreon.abrirPainelMestre()'),
    ('sessao', 'Iniciar nova sessão', 'icons/magic/time/clock-stopwatch-white-blue.webp', 'EemPatreon.novaSessao()'),
    ('criacao', 'Criação de Personagem', 'icons/magic/symbols/star-yellow.webp',
     'const a = canvas.tokens.controlled[0]?.actor ?? game.user.character\nif (a) EemPatreon.abrirCriacao(a)\nelse ui.notifications.warn("Selecione um token ou defina o seu personagem.")'),
    ('nivel', 'Subir de Nível', 'icons/magic/control/buff-strength-muscle-damage-orange.webp',
     'const a = canvas.tokens.controlled[0]?.actor ?? game.user.character\nif (a) EemPatreon.abrirSubirNivel(a)\nelse ui.notifications.warn("Selecione um token ou defina o seu personagem.")'),
]


def build_macros(P_mac):
    for i, (k, nome, img, cmd) in enumerate(MACROS):
        mid = gid('macros', k)
        P_mac.add({'_id': mid, 'name': nome, 'type': 'script', 'img': img, 'command': cmd, 'scope': 'global',
                   'author': None, 'folder': None, 'sort': i, 'ownership': {'default': 0}, 'flags': {},
                   '_stats': STATS, '_key': f'!macros!{mid}'})


# ------------------------------------------------------------ itens mágicos
CAT_IM = {  # tipo do compendium -> (rótulo PT, traitType do sistema, ícone padrão)
    'Alchemicals': ('Alquímicos', 'alchemical', 'pocao'),
    'Belts': ('Cintos', 'clothing', 'roupa'),
    'Bladed Weapons': ('Armas Cortantes', 'bladed', 'espada'),
    'Blunt Weapons': ('Armas de Impacto', 'blunt', 'martelo_guerra'),
    'Chest Armor': ('Armaduras de Peito', 'armorMedium', 'armadura'),
    'Cloaks & Capes': ('Capas e Mantos', 'clothing', 'capa'),
    'Containers': ('Recipientes', 'containerMedium', 'saco'),
    'Flexible Weapons': ('Armas Flexíveis', 'flexible', 'chicote'),
    'Food & Drink': ('Comidas e Bebidas', 'consumable', 'comida'),
    'Footwear': ('Calçados', 'clothing', 'bota'),
    'Gloves': ('Luvas', 'clothing', 'punho'),
    'Headwear': ('Chapéus e Elmos', 'clothing', 'chapeu'),
    'Jewelry': ('Joias', 'trinket', 'joia'),
    'Legwear': ('Calças e Perneiras', 'clothing', 'roupa'),
    'Mount Armor': ('Armaduras de Montaria', 'armorMount', 'ferradura'),
    'Musical Instruments': ('Instrumentos Musicais', 'tool', 'alaude'),
    'Pets & Personalities': ('Mascotes e Personalidades', 'trinket', 'pata'),
    'Polearms': ('Armas de Haste', 'polearm', 'lanca'),
    'Ranged Weapons': ('Armas à Distância', 'ranged', 'arco'),
    'Robes & Shirts': ('Túnicas e Camisas', 'clothing', 'roupa'),
    'Shields': ('Escudos', 'armorMediumShield', 'escudo'),
    'Tools': ('Ferramentas', 'tool', 'chave_inglesa'),
    'Trinkets': ('Bugigangas', 'trinket', 'objeto_estranho'),
}
GRUPO_ARMA = {k: True for k in ('Bladed Weapons', 'Blunt Weapons', 'Flexible Weapons', 'Polearms', 'Ranged Weapons',
                                'Chest Armor', 'Shields', 'Mount Armor')}
ICONES_EQUIP = {'espada', 'espadas_cruzadas', 'machado', 'martelo', 'martelo_guerra', 'lanca', 'arco', 'estilingue', 'bacamarte',
                'chicote', 'corda', 'corrente_quebrada', 'adaga_costas', 'cajado', 'escudo', 'escudo_brasao', 'escudo_espada',
                'armadura', 'elmo', 'ferradura', 'rede', 'gancho', 'picareta', 'carapaca', 'alvo'}
ARMADURA_IM = {'Chest Armor (Heavy)': ('armorHeavy', 'Pesada'), 'Chest Armor (Medium)': ('armorMedium', 'Média'),
               'Chest Armor (Light)': ('armorLight', 'Leve')}


def build_itens_magicos(P_im, P_tab, criacao):
    """Magic Item Compendium: 400 itens (gear), a tabela 1d400 e uma tabela por tipo (1dN)."""
    itens = json.loads((DADOS / 'itens-magicos.json').read_text(encoding='utf-8'))
    raiz_t = P_tab.add(folder('tabelas', 'itens-magicos', 'Itens Mágicos', 'RollTable', sort=5))
    pastas, por_tipo, cliente = {}, {}, []
    ordem = sorted(CAT_IM, key=lambda k: CAT_IM[k][0])
    for i, k in enumerate(ordem):
        pastas[k] = P_im.add(folder('itens-magicos', k, CAT_IM[k][0], 'Item', sort=i))
    for o in itens:
        k = o['tipo']
        rot, trait, ic = CAT_IM[k]
        sub = o.get('subtipo')
        if sub in ARMADURA_IM:
            trait = ARMADURA_IM[sub][0]
        prop = o['propriedades']
        if k == 'Shields':
            m = re.match(r'Escudo (pequeno|médio|grande)', prop, re.I)
            trait = {'pequeno': 'armorSmallShield', 'grande': 'armorLargeShield'}.get(m.group(1).lower() if m else '', trait)
        if prop.startswith('Armadura de Peças'):
            trait = 'armorPiecemeal'
        m = re.search(r'Dado de Uso 1?(d\d+)', prop)
        usage = m.group(1) if m and m.group(1) in ('d6', 'd8', 'd10', 'd12', 'd20') else ''
        esp = o['espacos']
        esp = '' if esp == '-' else (int(esp) if esp.isdigit() else esp)
        tipo_txt = rot + (f' ({ARMADURA_IM[sub][1]})' if sub in ARMADURA_IM else '')
        meta = (f'<p class="eem-im-meta"><strong>Item Mágico</strong> · {tipo_txt}'
                + (' · <strong>Amaldiçoado</strong>' if o['amaldicoado'] else '') + '</p>')
        desc = meta + cond_links(para(prop)) + f'<blockquote class="eem-im-historia"><p><em>{html.escape(o["historia"])}</em></p></blockquote>'
        mi, src = motivo_icone([o['nome_en']], '')
        if src != 'nome' or (GRUPO_ARMA.get(k) and mi not in ICONES_EQUIP):
            mi = ic
        img = f'modules/{MOD}/assets/icones/{mi}.svg'
        auto = inferir(prop, novo=False) or None
        flags = {'nome_en': o['nome_en'], 'magico': True, 'im': {'n': o['n'], 'tipo': k, 'dx': o['dx'], 'amaldicoado': o['amaldicoado']}}
        doc = P_im.add(make_item('itens-magicos', f'im/{o["n"]}', 'gear', o['nome'], desc,
                                 {'slots': esp, 'usage': usage, 'traitType': trait, 'worn': False, 'cost': ''},
                                 pastas[k]['_id'], flags, auto, img=img, sort=o['n']))
        u = uuid('itens-magicos', 'Item', doc['_id'])
        por_tipo.setdefault(k, []).append((o, doc, u))
        cliente.append({'n': o['n'], 'dx': o['dx'], 'tipo': k, 'sub': ARMADURA_IM.get(sub, (None, None))[1],
                        'nome': o['nome'], 'uuid': u, 'img': img, 'espacos': o['espacos'], 'uso': usage,
                        'amaldicoado': o['amaldicoado'], 'prop': prop, 'historia': o['historia']})

    def tabela(key, nome, linhas, formula, desc, sort):
        tid = gid('tabelas', key)
        res = []
        for o, doc, u in linhas:
            faixa = o['n'] if key == 'im/todos' else o['dx']
            rid = gid('tabelas', key, 'r', o['n'])
            res.append({'_id': rid, 'type': 'document', 'name': doc['name'], 'img': doc['img'], 'description': '',
                        'documentUuid': u, 'weight': 1, 'range': [faixa, faixa], 'drawn': False, 'flags': {},
                        '_key': f'!tables.results!{tid}.{rid}'})
        return P_tab.add({'_id': tid, 'name': nome, 'img': 'icons/svg/d20-grey.svg', 'description': para(desc),
                          'results': res, 'formula': formula, 'replacement': True, 'displayRoll': True,
                          'folder': raiz_t['_id'], 'sort': sort, 'ownership': {'default': 0}, 'flags': {},
                          '_stats': STATS, '_key': f'!tables!{tid}'})
    todos = [x for k in CAT_IM for x in por_tipo[k]]
    todos.sort(key=lambda x: x[0]['n'])
    t = tabela('im/todos', 'Itens Mágicos (1d400)', todos, '1d400',
               'Para rolar 1d400, role 1d4 (1: 1–100, 2: 101–200, 3: 201–300, 4: 301–400) e depois 1d100. '
               'Para um item de um tipo específico, use a tabela do tipo.', 0)
    cats = {}
    for i, k in enumerate(ordem):
        n = len(por_tipo[k])
        tb = tabela(f'im/{k}', f'Itens Mágicos: {CAT_IM[k][0]} (1d{n})', por_tipo[k], f'1d{n}', '', i + 1)
        cats[k] = {'nome': CAT_IM[k][0], 'dado': n, 'tabela': uuid('tabelas', 'RollTable', tb['_id']),
                   'icone': f'modules/{MOD}/assets/icones/{CAT_IM[k][2]}.svg'}
    criacao['tabelas']['itens-magicos'] = uuid('tabelas', 'RollTable', t['_id'])
    criacao['itens_magicos'] = {'tabela': criacao['tabelas']['itens-magicos'], 'categorias': cats}
    (ROOT / 'data').mkdir(exist_ok=True)
    (ROOT / 'data' / 'itens-magicos.json').write_text(json.dumps({'categorias': cats, 'itens': cliente}, ensure_ascii=False,
                                                                  separators=(',', ':')), encoding='utf-8')


def dev_bundle(packs):
    out = {}
    for name in ('classes', 'povos', 'profissoes', 'itens-magicos'):
        for d in packs[name].docs:
            if 'type' in d and d.get('system') is not None and d['_key'].startswith('!items!'):
                x = {k: v for k, v in d.items() if k not in ('_key', 'folder', 'sort', 'ownership')}
                x['effects'] = [{k: v for k, v in e.items() if k != '_key'} for e in d['effects']]
                out[uuid(name, 'Item', d['_id'])] = x
    (ROOT / 'data' / 'dev-itens.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def main():
    criacao = {'classes': [], 'classes_duplas': [], 'povos': [], 'terras': [], 'profissoes': [], 'tabelas': {}}
    P = {n: Pack(n) for n in ('classes', 'povos', 'profissoes', 'tabelas', 'diarios', 'macros', 'adversarios', 'cenas', 'itens-magicos')}
    load(DADOS / 'terras-natais-basico.yaml')  # preenche TERRA_PT antes dos povos
    build_macros(P['macros'])
    build_tabelas(P['tabelas'], criacao)
    build_itens_magicos(P['itens-magicos'], P['tabelas'], criacao)
    build_classes(P['classes'], P['tabelas'], P['diarios'], criacao)
    build_povos(P['povos'], P['diarios'], criacao)
    P['diarios'].add(build_terras(P['diarios'], criacao))
    build_profissoes(P['profissoes'], P['diarios'], criacao)
    build_adversarios(P['adversarios'], criacao)
    build_diarios_md(P['diarios'], P['tabelas'], criacao)
    build_cenas(P['cenas'])
    for p in P.values():
        p.write()
        print(p.name, len(p.docs))
    (ROOT / 'data').mkdir(exist_ok=True)
    dev_bundle(P)
    (ROOT / 'data' / 'criacao.json').write_text(json.dumps(criacao, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('criacao.json', len(criacao['classes']), 'classes +', len(criacao['classes_duplas']), 'dupla(s)', len(criacao['povos']), 'povos',
          len(criacao['terras']), 'terras', len(criacao['profissoes']), 'profissões')


if __name__ == '__main__':
    main()
