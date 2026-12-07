// Menu de Criação de Personagem (no estilo do Daggerheart da Foundryborne).
import { ID, SKILLS, ATRIBUTOS, TAMANHOS, tpl, estado, dadosItem } from './util.mjs'

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api
const TextEditor = foundry.applications.ux.TextEditor.implementation

const PASSOS = [
  { id: 'classe', nome: 'Classe', icone: 'fa-hat-wizard' },
  { id: 'povo', nome: 'Povo', icone: 'fa-people-group' },
  { id: 'atributos', nome: 'Atributos', icone: 'fa-dice-d20' },
  { id: 'terra', nome: 'Terra Natal', icone: 'fa-map-location-dot' },
  { id: 'beneficios', nome: 'Benefícios', icone: 'fa-star' },
  { id: 'historia', nome: 'História', icone: 'fa-book-open' },
  { id: 'resumo', nome: 'Resumo', icone: 'fa-check-double' },
]
const VALORES_ATRIB = [2, 1, 0, -1]
const MUNDANO = 'Compendium.land-of-eem-rpg.tables.RollTable.O2keMTCY0OoSvvOb'
/** Compara nomes de Terras sem diferenciar maiúsculas ("Costa dos Velhacos" = "Costa Dos Velhacos"). */
const mesmoNome = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()
const sinal = (v) => (v > 0 ? `+${v}` : v < 0 ? `–${Math.abs(v)}` : '0')

export class CriacaoPersonagem extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({ actor, ...opts } = {}) {
    super({ id: `eem-criacao-${actor.id}`, ...opts })
    this.actor = actor
    this.passo = 'classe'
    this.filtroPovo = 'todos'
    this.s = {
      classe: null, povo: null, tamanho: null, bonus: null, penalidade: null, modoPovo: 'um', benPovo: [], pecPovo: [],
      atrib: { vim: null, vigor: null, knack: null, knowhow: null }, ajuste: { m2: null, m1: null, p0: null, pm1: null },
      terra: null, profs: [], armado: false,
      escolhas: {}, trocarHab: '', profissao: '',
      nome: actor.name === 'Novo Personagem' ? '' : actor.name, pronomes: actor.system.pronouns ?? '',
      biografia: '', aliados: [], rivais: [], ideal: '', defeito: '', missao: '', missoesExtra: [], relacionamento: '',
      profsEscolha: {},
    }
  }

  static DEFAULT_OPTIONS = {
    classes: ['eem-patreon', 'eem-criacao'],
    tag: 'form',
    window: { title: 'Criação de Personagem', icon: 'fas fa-wand-magic-sparkles', resizable: true },
    position: { width: 1000, height: 760 },
    form: { submitOnChange: false, closeOnSubmit: false },
    actions: {
      irPasso: CriacaoPersonagem.#irPasso,
      proximo: CriacaoPersonagem.#proximo,
      voltar: CriacaoPersonagem.#voltar,
      escolherClasse: CriacaoPersonagem.#escolherClasse,
      escolherPovo: CriacaoPersonagem.#escolherPovo,
      filtrarPovo: CriacaoPersonagem.#filtrarPovo,
      escolherTerra: CriacaoPersonagem.#escolherTerra,
      rolarHistoria: CriacaoPersonagem.#rolarHistoria,
      rolarAtributos: CriacaoPersonagem.#rolarAtributos,
      abrirDiario: (_e, el) => fromUuid(el.dataset.uuid).then((d) => d?.sheet.render(true)),
      finalizar: CriacaoPersonagem.#finalizar,
    },
  }

  static get PARTS() {
    return {
      nav: { template: tpl('criacao/nav.hbs') },
      corpo: { template: tpl('criacao/corpo.hbs'), scrollable: ['.eem-scroll'] },
      rodape: { template: tpl('criacao/rodape.hbs') },
    }
  }

  get title() { return `Criação de Personagem: ${this.actor.name}` }
  get dados() { return estado.api.dados }
  get classe() { return this.dados.classes.find((c) => c.id === this.s.classe) }
  get povo() { return this.dados.povos.find((p) => p.id === this.s.povo) }
  get terra() { return this.dados.terras.find((t) => t.id === this.s.terra) }

  // ----------------------------------------------------------- validações
  feito(passo) {
    const s = this.s
    switch (passo) {
      case 'classe': return !!s.classe
      case 'povo': {
        const p = this.povo
        if (!p) return false
        const n = s.modoPovo === 'dois' ? 2 : 1
        return !!s.bonus && !!s.penalidade && s.benPovo.length === n && (s.modoPovo === 'um' || s.pecPovo.length === 1)
          && (!p.tamanho?.length || p.tamanho.length === 1 || !!s.tamanho)
      }
      case 'atributos': {
        const v = Object.values(s.atrib)
        if (v.some((x) => x === null || x === '')) return false
        const ord = v.map(Number).sort((a, b) => b - a)
        if (ord.join() !== '2,1,0,-1') return false
        return Object.entries(this.ajustesValidos()).every(([k, ops]) => !ops.length || !!s.ajuste[k])
      }
      case 'terra': {
        const t = this.terra
        if (!t) return false
        return s.profs.length === this.nProfsTerra()
      }
      case 'beneficios': {
        const c = this.classe
        if (!c) return false
        return c.beneficios.every((g, i) => g.escolha === 'todos' || !!s.escolhas[i]) && (!s.trocarHab || !!s.profissao)
          && this.ajustes().profsEscolha.every((e) => (s.profsEscolha[e.chave] ?? []).length === e.n)
      }
      case 'historia': return !!s.nome
      case 'resumo': return PASSOS.slice(0, -1).every((p) => this.feito(p.id))
    }
  }

  /**
   * Ajustes que as características escolhidas fazem na criação (campo `criacao` de data/criacao.json):
   * nº de Aliados/Rivais da Biografia (ex.: Velhas Rixas = 2 Rivais e nenhum Aliado), Aliados/Rivais/Missões extras,
   * Defeitos fixos, nº de Proficiências da Terra Natal, Proficiências a escolher e equipamento extra.
   */
  ajustes() {
    const h = this.classe?.historia ?? {}
    const itens = this.itensEscolhidos().filter((it) => it.criacao)
    const fonte = (it) => it.nome_pt || it.nome
    const r = { aliados: 1, rivais: 1, aliadosExtra: [], rivaisExtra: [], missoes: [], defeitos: [], profsTerra: 2, profsEscolha: [], equipamento: [], notas: [] }
    for (const it of itens) {
      const c = it.criacao
      r.notas.push({ fonte: fonte(it), texto: it.texto })
      if (c.aliados !== undefined) r.aliados = c.aliados
      if (c.rivais !== undefined) r.rivais = c.rivais
      for (const x of c.aliados_extra ?? []) r.aliadosExtra.push({ ...x, fonte: fonte(it) })
      for (const x of c.rivais_extra ?? []) r.rivaisExtra.push({ ...x, fonte: fonte(it) })
      for (const x of c.missoes_extra ?? []) r.missoes.push({ ...x, fonte: fonte(it) })
      if (c.defeito) r.defeitos.push({ texto: c.defeito, fonte: fonte(it) })
      if (c.proficiencias_terra) r.profsTerra = Math.max(r.profsTerra, c.proficiencias_terra)
      if (c.proficiencias_terra_extra) r.profsTerraExtra = (r.profsTerraExtra ?? 0) + c.proficiencias_terra_extra
      if (c.proficiencias_escolha) r.profsEscolha.push({ ...c.proficiencias_escolha, chave: it.uuid, fonte: fonte(it) })
      for (const e of c.equipamento ?? []) r.equipamento.push({ ...e, fonte: fonte(it) })
    }
    r.profsTerra += r.profsTerraExtra ?? 0
    const vagas = (n, base, dica) => Array.from({ length: n }, (_, i) => ({ rotulo: n > 1 ? `${base} ${i + 1}` : base, dica }))
    r.vagasAliado = [...vagas(r.aliados, 'Aliado', h.aliado), ...r.aliadosExtra.map((x) => ({ rotulo: x.rotulo, dica: x.dica, fonte: x.fonte }))]
    r.vagasRival = [...vagas(r.rivais, 'Rival', h.rival), ...r.rivaisExtra.map((x) => ({ rotulo: x.rotulo, dica: x.dica, fonte: x.fonte }))]
    return r
  }

  /** Quantas Proficiências da Terra Natal o PJ escolhe (2, ou mais com Escola Técnica/School). */
  nProfsTerra() {
    return Math.min(this.ajustes().profsTerra, this.terra?.proficiencias?.length ?? 0)
  }

  /** Proficiências de todas as fontes da criação (Terra Natal e escolhas de Benefícios). */
  todasProfs() {
    const s = this.s
    const extras = this.ajustes().profsEscolha.flatMap((e) => s.profsEscolha[e.chave] ?? [])
    return [...new Set([...s.profs, ...extras])]
  }

  /** Perícias candidatas a cada ajuste (a partir do valor base vindo do Atributo). */
  ajustesValidos() {
    const base = this.periciasBase()
    const de = (v) => Object.entries(base).filter(([, x]) => x === v).map(([k]) => k)
    return { m2: de(2), m1: de(1), p0: de(0), pm1: de(-1) }
  }

  periciasBase() {
    const out = {}
    for (const [at, d] of Object.entries(ATRIBUTOS)) {
      const v = this.s.atrib[at]
      for (const p of d.pericias) out[p] = v === null || v === '' ? null : Number(v)
    }
    return out
  }

  /** Perícias finais: base do Atributo, ajustes e bônus/penalidade do Povo (limite ±3). */
  periciasFinais() {
    const out = { ...this.periciasBase() }
    const aj = this.s.ajuste
    if (aj.m2) out[aj.m2] -= 1
    if (aj.m1) out[aj.m1] -= 1
    if (aj.p0) out[aj.p0] += 1
    if (aj.pm1) out[aj.pm1] += 1
    if (this.s.bonus && out[this.s.bonus] !== null) out[this.s.bonus] += 1
    if (this.s.penalidade && out[this.s.penalidade] !== null) out[this.s.penalidade] -= 1
    for (const k in out) if (out[k] !== null) out[k] = Math.clamp(out[k], -3, 3)
    return out
  }

  estatisticas() {
    const c = this.classe
    const a = Object.fromEntries(Object.entries(this.s.atrib).map(([k, v]) => [k, v === null || v === '' ? 0 : Number(v)]))
    const p = this.periciasFinais()
    return {
      coragem: c ? c.coragem.base + a.vim : null,
      pavor: c ? `1${c.pavor}` : null,
      ataque: a.vigor, defesa: -a.knack, pm: 3 + a.knowhow,
      inventario: 20 + (p.might ?? 0) + (p.vitality ?? 0),
    }
  }

  // ------------------------------------------------------------- contexto
  async _prepareContext() {
    const s = this.s
    const c = this.classe
    const p = this.povo
    const t = this.terra
    const idx = PASSOS.findIndex((x) => x.id === this.passo)
    const travado = c?.classe_e_povo
    // escolhas que deixaram de valer quando outra característica foi trocada
    if (t && s.profs.length > this.nProfsTerra()) s.profs = s.profs.slice(0, this.nProfsTerra())
    const chaves = this.ajustes().profsEscolha.map((e) => e.chave)
    for (const k in s.profsEscolha) if (!chaves.includes(k)) delete s.profsEscolha[k]
    const ctx = {
      passo: this.passo, s,
      passos: PASSOS.map((x, i) => ({ ...x, ativo: x.id === this.passo, feito: this.feito(x.id), num: i + 1 })),
      primeiro: idx === 0, ultimo: idx === PASSOS.length - 1, podeAvancar: this.feito(this.passo),
      [`p_${this.passo}`]: true,
      classe: c, povo: p, terra: t, filtroPovo: this.filtroPovo,
    }
    if (this.passo === 'classe') {
      ctx.classes = this.dados.classes.map((x) => ({ ...x, sel: x.id === s.classe, basico: x.fonte === 'Livro Básico' }))
      if (c) ctx.nv1 = c.habilidades[1] ?? c.habilidades['1']
    }
    if (this.passo === 'povo') {
      let povos = this.dados.povos.filter((x) => !x.so_classe || x.so_classe === s.classe)
      if (travado) povos = povos.filter((x) => x.id === travado)
      else if (this.filtroPovo !== 'todos') povos = povos.filter((x) => x.grupo === this.filtroPovo)
      ctx.travado = travado
      ctx.povos = povos.map((x) => ({ ...x, sel: x.id === s.povo }))
      if (p) {
        ctx.tamanhos = (p.tamanho ?? []).map((k) => ({ k, nome: TAMANHOS[k] ?? k, sel: s.tamanho === k || p.tamanho.length === 1 }))
        ctx.bonus = (p.pericias?.bonus ?? []).map((k) => ({ k, nome: SKILLS[k], sel: s.bonus === k }))
        ctx.penalidades = (p.pericias?.penalidade ?? []).map((k) => ({ k, nome: SKILLS[k], sel: s.penalidade === k }))
        ctx.ben = p.beneficios.map((b) => ({ ...b, sel: s.benPovo.includes(b.id) }))
        ctx.pec = p.peculiaridades.map((b) => ({ ...b, sel: s.pecPovo.includes(b.id) }))
        ctx.nBen = s.modoPovo === 'dois' ? 2 : 1
        ctx.tamanhoTexto = (p.tamanho ?? []).map((k) => TAMANHOS[k]).join(', ')
      }
    }
    if (this.passo === 'atributos') {
      ctx.atributos = Object.entries(ATRIBUTOS).map(([k, d]) => ({
        k, nome: d.nome, valor: s.atrib[k], pericias: d.pericias.map((x) => SKILLS[x]).join(', '),
        opcoes: VALORES_ATRIB.map((v) => ({ v, rot: sinal(v), sel: String(s.atrib[k]) === String(v), usado: Object.entries(s.atrib).some(([k2, v2]) => k2 !== k && String(v2) === String(v)) })),
      }))
      const aj = this.ajustesValidos()
      const rot = { m2: '–1 numa Perícia +2', m1: '–1 numa Perícia +1', p0: '+1 numa Perícia +0', pm1: '+1 numa Perícia –1' }
      ctx.ajustes = Object.entries(aj).map(([k, ops]) => ({ k, rot: rot[k], ops: ops.map((o) => ({ o, nome: SKILLS[o], sel: s.ajuste[k] === o })) }))
      const fin = this.periciasFinais()
      ctx.pericias = Object.entries(ATRIBUTOS).map(([k, d]) => ({
        nome: d.nome, lista: d.pericias.map((x) => ({ nome: SKILLS[x], valor: fin[x] === null ? '—' : sinal(fin[x]), povo: x === s.bonus ? '+1' : x === s.penalidade ? '–1' : '' })),
      }))
      ctx.est = this.estatisticas()
      ctx.xpInicial = p?.xp_inicial
    }
    if (this.passo === 'terra') {
      const nomes = p?.terras_natais ?? []
      ctx.terras = this.dados.terras.filter((x) => !nomes.length || nomes.some((n) => mesmoNome(n, x.nome))).map((x) => ({ ...x, sel: x.id === s.terra }))
      ctx.outras = this.dados.terras.filter((x) => nomes.length && !nomes.some((n) => mesmoNome(n, x.nome)) && x.id !== 'thalatos').map((x) => ({ ...x, sel: x.id === s.terra }))
      if (t) {
        ctx.profs = (t.proficiencias ?? []).map((x) => ({ x, sel: s.profs.includes(x) }))
        ctx.nProfs = this.nProfsTerra()
        ctx.terraDesc = await TextEditor.enrichHTML(t.descricao?.startsWith('<') ? t.descricao : `<p>${t.descricao ?? ''}</p>`)
      }
    }
    if (this.passo === 'beneficios' && c) {
      ctx.grupos = c.beneficios.map((g, i) => ({
        ...g, i, todos: g.escolha === 'todos',
        itens: g.itens.map((b) => ({ ...b, sel: g.escolha === 'todos' || s.escolhas[i] === b.id })),
      }))
      ctx.nv1 = (c.habilidades[1] ?? c.habilidades['1']).map((h) => ({ ...h, troca: s.trocarHab === h.id }))
      ctx.profissoes = this.dados.profissoes.map((x) => ({ id: x.id, nome: x.nome, grau1: x.graus[0], sel: s.profissao === x.id }))
      ctx.profSel = this.dados.profissoes.find((x) => x.id === s.profissao)
      ctx.escolhasProf = this.ajustes().profsEscolha.map((e) => ({
        ...e, opcoes: e.opcoes.map((o) => ({ o, sel: (s.profsEscolha[e.chave] ?? []).includes(o) })),
      }))
    }
    if (this.passo === 'historia' && c) {
      const h = c.historia ?? {}
      ctx.h = h
      const op = (lista, campo) => (lista ?? []).map((x, i) => ({ x, i: i + 1, sel: s[campo] === x }))
      ctx.opts = {
        biografia: op(h.biografia, 'biografia'), ideal: op(h.ideais, 'ideal'), defeito: op(h.defeitos, 'defeito'),
        missao: op(h.missoes, 'missao'), relacionamento: op(h.relacionamentos, 'relacionamento'),
      }
      const aj = this.ajustes()
      ctx.aj = aj
      ctx.aliados = aj.vagasAliado.map((v, i) => ({ ...v, i, valor: s.aliados[i] ?? '' }))
      ctx.rivais = aj.vagasRival.map((v, i) => ({ ...v, i, valor: s.rivais[i] ?? '' }))
      ctx.missoesExtra = aj.missoes.map((v, i) => ({ ...v, i, valor: s.missoesExtra[i] ?? '' }))
    }
    if (this.passo === 'resumo') ctx.resumo = await this.resumo()
    return ctx
  }

  async resumo() {
    const s = this.s
    const c = this.classe
    const p = this.povo
    const t = this.terra
    const fin = this.periciasFinais()
    return {
      faltando: PASSOS.slice(0, -1).filter((x) => !this.feito(x.id)).map((x) => x.nome),
      est: this.estatisticas(),
      atributos: Object.entries(ATRIBUTOS).map(([k, d]) => ({ nome: d.nome, valor: sinal(Number(s.atrib[k] ?? 0)), pericias: d.pericias.map((x) => `${SKILLS[x]} ${fin[x] === null ? '—' : sinal(fin[x])}`).join(', ') })),
      itens: this.itensEscolhidos().map((x) => x.nome),
      equipamento: [...this.equipamentoTerra().map((e) => e.nome), ...this.equipamentoExtra().map((e) => (e.quantidade ? `${e.nome} (${e.quantidade})` : e.nome)),
        (s.armado ? '1 arma Mundana (escolha do jogador)' : '2 itens Mundanos aleatórios')],
      profs: this.todasProfs(),
      bio: this.bioFinal(),
      classe: c?.nome, povo: p?.nome, terra: t?.nome, tamanho: TAMANHOS[s.tamanho ?? p?.tamanho?.[0]],
    }
  }

  /** Equipamento da Terra Natal, sem o que o Povo troca (ex.: Sputter-Person começa com Materiais em vez de cantil e rações). */
  equipamentoTerra() {
    const eq = this.terra?.equipamento ?? []
    const ex = this.povo?.equipamento_extra
    const remover = (ex && typeof ex === 'object' && !Array.isArray(ex) ? ex.remover : null) ?? []
    return eq.filter((e) => !remover.some((r) => e.nome.toLowerCase().startsWith(r.toLowerCase())))
  }

  /** Equipamento extra vindo do Povo e das características escolhidas. */
  equipamentoExtra() {
    const ex = this.povo?.equipamento_extra
    const out = []
    if (ex && typeof ex === 'object' && !Array.isArray(ex)) out.push(...(ex.adicionar ?? []))
    else for (const e of [].concat(ex ?? [])) if (typeof e === 'string') out.push({ nome: e })
    out.push(...this.ajustes().equipamento)
    return out
  }

  /** Textos finais de Biografia (Aliados e Rivais), Defeitos e Missões, já com os ajustes. */
  bioFinal() {
    const s = this.s
    const aj = this.ajustes()
    const aliados = aj.vagasAliado.map((v, i) => ({ rotulo: v.rotulo, valor: (s.aliados[i] ?? '').trim() })).filter((x) => x.valor)
    const rivais = aj.vagasRival.map((v, i) => ({ rotulo: v.rotulo, valor: (s.rivais[i] ?? '').trim() })).filter((x) => x.valor)
    const defeitos = [s.defeito, ...aj.defeitos.map((d) => d.texto)].filter(Boolean)
    const missoes = [s.missao, ...aj.missoes.map((m, i) => (s.missoesExtra[i] ?? '').trim())].filter(Boolean)
    return { aliados, rivais, defeitos, missoes }
  }

  /** Lista {nome, uuid} de todos os itens que irão para a ficha. */
  itensEscolhidos() {
    const s = this.s
    const c = this.classe
    const p = this.povo
    const out = []
    if (c) {
      c.beneficios.forEach((g, i) => g.itens.forEach((b) => {
        if (g.escolha === 'todos' || s.escolhas[i] === b.id) out.push(b)
      }))
      for (const h of c.habilidades[1] ?? c.habilidades['1']) {
        if (s.trocarHab === h.id && s.profissao) {
          const pr = this.dados.profissoes.find((x) => x.id === s.profissao)
          if (pr) out.push({ ...pr.graus[0], nome: `${pr.graus[0].nome} (${pr.nome})`, profissao: pr.id })
        } else out.push(h)
      }
    }
    if (p) {
      for (const b of p.beneficios) if (s.benPovo.includes(b.id)) out.push(b)
      for (const b of p.peculiaridades) if (s.pecPovo.includes(b.id)) out.push(b)
    }
    return out
  }

  // ---------------------------------------------------------- renderização
  _onRender(context, options) {
    super._onRender(context, options)
    this.element.querySelectorAll('[data-campo]').forEach((el) => {
      el.addEventListener('change', (ev) => this.#mudarCampo(ev.currentTarget))
    })
  }

  #mudarCampo(el) {
    const campo = el.dataset.campo
    const s = this.s
    const valor = el.type === 'checkbox' ? el.checked : el.value
    const lista = (arr, id, on, max) => {
      const a = arr.filter((x) => x !== id)
      if (on) a.push(id)
      while (a.length > max) a.shift()
      return a
    }
    if (campo.startsWith('atrib.')) s.atrib[campo.slice(6)] = valor === '' ? null : Number(valor)
    else if (campo.startsWith('ajuste.')) s.ajuste[campo.slice(7)] = valor || null
    else if (campo === 'benPovo') s.benPovo = lista(s.benPovo, el.value, el.checked, s.modoPovo === 'dois' ? 2 : 1)
    else if (campo === 'pecPovo') s.pecPovo = lista(s.pecPovo, el.value, el.checked, 1)
    else if (campo === 'profs') s.profs = lista(s.profs, el.value, el.checked, this.nProfsTerra())
    else if (campo.startsWith('profEscolha.')) {
      const e = this.ajustes().profsEscolha.find((x) => x.chave === campo.slice(12))
      if (e) s.profsEscolha[e.chave] = lista(s.profsEscolha[e.chave] ?? [], el.value, el.checked, e.n)
    }
    else if (/^(aliados|rivais|missoesExtra)\.\d+$/.test(campo)) { const [k, i] = campo.split('.'); s[k][Number(i)] = valor }
    else if (campo.startsWith('escolha.')) s.escolhas[campo.slice(8)] = valor
    else if (campo === 'modoPovo') { s.modoPovo = valor; if (valor === 'um') { s.benPovo = s.benPovo.slice(0, 1); s.pecPovo = [] } }
    else s[campo] = valor
    if (campo.startsWith('atrib.')) {
      // ajustes ficam inválidos quando os Atributos mudam
      const aj = this.ajustesValidos()
      for (const k in s.ajuste) if (s.ajuste[k] && !aj[k].includes(s.ajuste[k])) s.ajuste[k] = null
    }
    const texto = (['nome', 'pronomes', 'biografia', 'ideal', 'defeito', 'missao', 'relacionamento'].includes(campo) || /^(aliados|rivais|missoesExtra)\./.test(campo))
      && el.tagName !== 'SELECT' && el.type !== 'radio'
    if (texto) this.render({ parts: ['nav', 'rodape'] })
    else this.render()
  }

  static #irPasso(_e, el) { this.passo = el.dataset.passo; this.render() }
  static #proximo() {
    const i = PASSOS.findIndex((x) => x.id === this.passo)
    if (i < PASSOS.length - 1) { this.passo = PASSOS[i + 1].id; this.render() }
  }
  static #voltar() {
    const i = PASSOS.findIndex((x) => x.id === this.passo)
    if (i > 0) { this.passo = PASSOS[i - 1].id; this.render() }
  }
  static #escolherClasse(_e, el) {
    const s = this.s
    if (s.classe !== el.dataset.id) { s.escolhas = {}; s.trocarHab = ''; s.profissao = ''; s.profsEscolha = {}; s.biografia = s.ideal = s.defeito = s.missao = s.relacionamento = '' }
    s.classe = el.dataset.id
    const trav = this.classe?.classe_e_povo
    if (trav) CriacaoPersonagem.#selecionarPovo.call(this, trav)
    else if (this.povo?.so_classe) CriacaoPersonagem.#selecionarPovo.call(this, null)
    this.render()
  }
  static #selecionarPovo(id) {
    const s = this.s
    if (s.povo === id) return
    s.povo = id
    s.bonus = s.penalidade = null
    s.benPovo = []; s.pecPovo = []
    const p = this.povo
    s.tamanho = p?.tamanho?.length === 1 ? p.tamanho[0] : null
    s.terra = null; s.profs = []
    if (p?.terras_natais?.length === 1) {
      const t = this.dados.terras.find((x) => mesmoNome(x.nome, p.terras_natais[0]))
      if (t) s.terra = t.id
    }
  }
  static #escolherPovo(_e, el) { CriacaoPersonagem.#selecionarPovo.call(this, el.dataset.id); this.render() }
  static #filtrarPovo(_e, el) { this.filtroPovo = el.dataset.filtro; this.render() }
  static #escolherTerra(_e, el) { if (this.s.terra !== el.dataset.id) { this.s.terra = el.dataset.id; this.s.profs = [] } this.render() }
  static async #rolarHistoria(_e, el) {
    const campo = el.dataset.campo
    const h = this.classe?.historia ?? {}
    const lista = { biografia: h.biografia, ideal: h.ideais, defeito: h.defeitos, missao: h.missoes, relacionamento: h.relacionamentos }[campo] ?? []
    if (!lista.length) return
    const r = await new Roll(`1d${lista.length}`).evaluate()
    this.s[campo] = lista[r.total - 1]
    this.render()
  }
  static async #rolarAtributos() {
    // distribuição aleatória de +2/+1/0/–1
    const v = [...VALORES_ATRIB].sort(() => Math.random() - 0.5)
    Object.keys(this.s.atrib).forEach((k, i) => { this.s.atrib[k] = v[i] })
    for (const k in this.s.ajuste) this.s.ajuste[k] = null
    this.render()
  }

  // -------------------------------------------------------------- finalizar
  static async #finalizar() {
    if (!this.feito('resumo')) return ui.notifications.warn('Ainda faltam passos para concluir.')
    const actor = this.actor
    const s = this.s
    const c = this.classe
    const p = this.povo
    const t = this.terra
    const antigos = actor.items.filter((i) => ['ability', 'perk', 'quirk'].includes(i.type))
    if (antigos.length) {
      const ok = await DialogV2.confirm({
        window: { title: 'Criação de Personagem' },
        content: `<p>${actor.name} já tem ${antigos.length} Habilidades, Benefícios ou Peculiaridades. Substituir por estas escolhas? (O equipamento é mantido.)</p>`,
        rejectClose: false,
      })
      if (!ok) return
      await actor.deleteEmbeddedDocuments('Item', antigos.map((i) => i.id))
    }
    const est = this.estatisticas()
    const fin = this.periciasFinais()
    const esc = (x) => (foundry.utils.escapeHTML ? foundry.utils.escapeHTML(x) : x)
    const html = (x) => (x ? `<p>${esc(x)}</p>` : '')
    const bio = this.bioFinal()
    const update = {
      name: s.nome || actor.name,
      'system.pronouns': s.pronomes,
      'system.class': c.nome, 'system.folk': p.nome, 'system.homeland': t.nome,
      'system.size': s.tamanho ?? p.tamanho?.[0] ?? 'medium',
      'system.level': 1,
      'system.attributes': Object.fromEntries(Object.entries(s.atrib).map(([k, v]) => [k, Number(v)])),
      'system.skills': fin,
      'system.courage': { max: est.coragem, value: est.coragem },
      'system.dreadDie': c.pavor, 'system.dreadMod': 0, 'system.dread': `1${c.pavor}`,
      'system.attack': est.ataque, 'system.defense': est.defesa,
      'system.qp': { max: est.pm, value: est.pm },
      'system.inventory.max': est.inventario,
      'system.proficiencies': [...new Set([...(actor.system.proficiencies ?? []), ...this.todasProfs()])],
      'system.deficiencies': [...new Set([...(actor.system.deficiencies ?? []), ...[].concat(p.extra?.deficiencia ?? [])])],
      'system.backstory': [html(s.biografia), ...bio.aliados.map((x) => html(`${x.rotulo}: ${x.valor}`)), ...bio.rivais.map((x) => html(`${x.rotulo}: ${x.valor}`))].join(''),
      'system.ideals': html(s.ideal), 'system.flaws': bio.defeitos.map(html).join(''), 'system.personalQuest': bio.missoes.map(html).join(''),
      'system.relationships': html(s.relacionamento),
      [`flags.${ID}.criacao`]: { classe: c.id, povo: p.id, terra: t.id, profissoes: s.profissao ? [{ id: s.profissao, grau: 1 }] : [] },
    }
    if (p.xp_inicial) update['system.xp'] = (actor.system.xp ?? 0) + Number(p.xp_inicial)
    if (c.arte && (!actor.img || actor.img.includes('mystery-man') || actor.img.includes('tokens/player'))) update.img = c.arte
    await actor.update(update)

    // Itens: benefícios, habilidades, povo
    const docs = []
    for (const it of this.itensEscolhidos()) {
      const d = await dadosItem(it.uuid)
      if (!d) { console.warn(ID, 'item não encontrado', it); continue }
      delete d._id
      d._stats = { ...(d._stats ?? {}), compendiumSource: it.uuid }
      d.system.collapsed = true
      if (d.type === 'ability' && d.flags?.[ID]?.tipo === 'habilidade') d.flags[ID].aprimorada = false
      if (it.profissao) d.flags[ID] = { ...d.flags[ID], substitui: s.trocarHab }
      docs.push(d)
    }
    // Equipamento da Terra Natal
    for (const e of this.equipamentoTerra()) {
      let d = e.uuid ? await fromUuid(e.uuid).then((x) => x?.toObject()).catch(() => null) : null
      if (d) { delete d._id; d._stats = { ...(d._stats ?? {}), compendiumSource: e.uuid } }
      else d = { name: e.nome, type: 'gear', system: { slots: e.espacos ?? 1, description: '' } }
      docs.push(d)
    }
    for (const e of this.equipamentoExtra()) {
      const nome = e.quantidade ? `${e.nome} (${e.quantidade})` : e.nome
      docs.push({ name: nome, type: 'gear', system: { slots: e.espacos ?? 1, description: e.texto ? html(e.texto) : '' } })
    }
    // 2 itens Mundanos aleatórios
    const sorteados = []
    if (!s.armado && !t.sem_equipamento) {
      const tabela = await fromUuid(MUNDANO).catch(() => null)
      for (let i = 0; i < 2 && tabela; i++) {
        const { results } = await tabela.draw({ displayChat: false })
        for (const r of results) {
          const u = r.documentUuid ?? (r.documentCollection && r.documentId ? `Compendium.${r.documentCollection}.Item.${r.documentId}` : null)
          const d = u ? await fromUuid(u).then((x) => x?.toObject()).catch(() => null) : null
          if (d) { delete d._id; docs.push(d); sorteados.push(d.name) } else sorteados.push(r.name || r.description)
        }
      }
    }
    if (docs.length) await actor.createEmbeddedDocuments('Item', docs)
    // Coragem começa cheia já com os bônus e penalidades dos itens (ex.: Pure Heart +1 por Nível, Fragile –3)
    const max = actor.system.courage?.max
    if (Number.isFinite(max) && actor.system.courage.value !== max) await actor.update({ 'system.courage.value': max })
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="eem-cartao"><h3><i class="fas fa-wand-magic-sparkles"></i> ${actor.name} está pronto!</h3><p>${c.nome} · ${p.nome} · ${t.nome}</p>${sorteados.length ? `<p>Itens Mundanos sorteados: ${sorteados.join(', ')}.</p>` : ''}${p.xp_inicial ? `<p>Ganhou ${p.xp_inicial} XP para gastar em Perícias antes de jogar.</p>` : ''}</div>`,
    })
    ui.notifications.info(`${actor.name} foi criado.`)
    this.close()
    actor.sheet.render(true)
  }
}
