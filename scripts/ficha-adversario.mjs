// Ficha ilustrada do adversário: mesmo pergaminho da ficha de personagem, com a descrição do Bestiário
// separada em cartas de Habilidade (com botões) e blocos de Combate, Social e Sobre.
import { ID, CONDICOES, estado, tpl } from './util.mjs'
import { CLASSE_FICHA, DADOS, sinal, listaCondicoes, iconeDoItem } from './ficha.mjs'

export const CLASSE_ADV = 'eem-adversario'
export const TIPOS = {
  creature: { nome: 'Criatura', cor: '#2F5D4A' }, critter: { nome: 'Bicho', cor: '#9A5A1E' }, creeper: { nome: 'Rastejante', cor: '#5B3F7A' },
  hero: { nome: 'Herói', cor: '#2E5A8A' }, fiend: { nome: 'Demônio', cor: '#8E2A1E' },
}
export const CLASSES = { goon: { nome: 'Capanga', n: 1, sigla: 'Cp' }, bruiser: { nome: 'Bruto', n: 2, sigla: 'B' }, champion: { nome: 'Campeão', n: 3, sigla: 'Cm' } }
const SIGLA = { Cp: 'goon', B: 'bruiser', Cm: 'champion' }
const COM_CORAGEM = ['creature', 'critter', 'hero', 'fiend']
const COM_NEGOCIAR = ['creature', 'critter', 'fiend']
// Em que aba vai cada seção (título <h3>) da descrição.
const ABA_DA_SECAO = { habilidades: 'combate', vulnerabilidades: 'combate', combate: 'combate', social: 'social', vitoria: 'social', derrota: 'social', manufatura: 'sobre' }
const CLASSE_DA_SECAO = { vulnerabilidades: 'perigo', vitoria: 'bom', derrota: 'mau', manufatura: 'oficio' }
export const ABAS = ['combate', 'social', 'sobre']

const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
const chave = (s) => semAcento(s).toLowerCase().trim()
const textoPuro = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Nome em maiúsculas (singular, sem acento) → id da condição. "ENREDADOS", "ENREDADA" e "PAVOR CONTÍNUO" também valem.
const COND_POR_NOME = Object.fromEntries(Object.entries(CONDICOES).map(([id, n]) => [chave(n).toUpperCase(), id]))
function condicaoDe(palavra) {
  const p = semAcento(palavra).toUpperCase().replace(/\s+/g, ' ')
  for (const c of [p, p.replace(/S$/, ''), p.replace(/AS?$/, 'O'), p.replace(/ES$/, '')]) if (COND_POR_NOME[c]) return COND_POR_NOME[c]
  return null
}

/** Aplica fn só ao texto fora das tags HTML (e fora de links já existentes). */
function noTexto(html, fn) {
  let dentroLink = 0
  return String(html).split(/(<[^>]+>)/).map((p) => {
    if (p.startsWith('<')) { if (/^<a[\s>]/i.test(p)) dentroLink++; else if (/^<\/a>/i.test(p)) dentroLink = Math.max(0, dentroLink - 1); return p }
    return dentroLink ? p : fn(p)
  }).join('')
}

/** Torna clicáveis os dados (1d4+1) e as condições em MAIÚSCULAS do texto de uma habilidade. */
export function realcar(html) {
  return noTexto(html, (t) => t
    .replace(/\b(\d*d(?:4|6|8|10|12|20|100))(\s*[+−-]\s*\d+)?\b/g, (m, d, mod) => {
      const f = (d.startsWith('d') ? `1${d}` : d) + (mod ? mod.replace(/\s/g, '').replace('−', '-') : '')
      return `<a class="eem-dado-link" data-action="eemRolar" data-formula="${f}" data-tooltip="Rolar ${f}"><i class="fas fa-dice"></i>${m}</a>`
    })
    .replace(/(?<!\p{L})(PAVOR CONT[IÍ]NUO|\p{Lu}{4,})(?!\p{L})/gu, (m) => {
      const id = condicaoDe(m)
      return id ? `<a class="eem-cond-link" data-action="eemCondAlvo" data-status="${id}" data-tooltip="${esc(CONDICOES[id])}: aplicar aos alvos marcados (sem alvo: mostrar no chat)">${m}</a>` : m
    }))
}

const FREQ = [
  [/uma vez a cada (\d+) rodadas/i, (m) => `A cada ${m[1]} rodadas`], [/a cada (\d+) rodadas/i, (m) => `A cada ${m[1]} rodadas`],
  [/uma vez (?:a cada|por) rodada/i, () => '1× por rodada'], [/uma vez por combate/i, () => '1× por Combate'],
  [/uma vez por conflito/i, () => '1× por Conflito'], [/uma vez por (?:cena|encontro)/i, () => '1× por cena'],
  [/uma vez por (?:dia|sess[aã]o)/i, () => '1× por dia'], [/quando (?:é |for )?derrotad/i, () => 'Ao ser derrotado'],
  [/no in[ií]cio de (?:um|cada) (?:conflito|combate)/i, () => 'Início do Conflito'],
]
const frequencia = (txt) => { for (const [rx, f] of FREQ) { const m = txt.match(rx); if (m) return f(m) } return '' }
const fazAtaque = (txt) => /\b(ataque|ataques|atacar|ataca|acerto)\b/i.test(txt)

/** Pedaços de primeiro nível (<p>, <ul>, <ol>, <table>...) de um trecho de HTML. */
function blocos(html) {
  const out = []
  const rx = /<(p|ul|ol|table|blockquote|div|h4|h5|figure)\b[^>]*>[\s\S]*?<\/\1>/gi
  let m, fim = 0
  while ((m = rx.exec(html))) {
    const solto = html.slice(fim, m.index).trim()
    if (solto) out.push(solto)
    out.push(m[0]); fim = rx.lastIndex
  }
  const resto = html.slice(fim).trim()
  if (resto) out.push(resto)
  return out
}

/**
 * Separa a descrição do adversário (formato do Bestiário) em abas.
 * Devolve { abas: {combate, social, sobre}, faixa, fonte, habilidades }.
 */
export function lerDescricao(html, classe) {
  html = String(html ?? '')
  const abas = Object.fromEntries(ABAS.map((a) => [a, { habilidades: [], blocos: [] }]))
  const partes = html.split(/<h3[^>]*>([\s\S]*?)<\/h3>/i)
  let intro = partes[0]
  let faixa = '', fonte = ''
  intro = intro.replace(/<p>\s*<strong>N[ií]vel<\/strong>\s*([^<]*?)(?:·\s*<strong>Classes?<\/strong>\s*([^<]*))?<\/p>/i, (_m, n, c) => {
    faixa = `Nível ${n.replace(/[\s·]+$/, '').trim()}`; if (c) faixa += ` · Classes ${c.trim()}`; return ''
  })
  intro = intro.replace(/<p>\s*<em>((?:Besti[aá]rio|Bestiary|Livro|Core)[^<]*)<\/em>\s*<\/p>/i, (_m, f) => { fonte = f.trim(); return '' })
  if (partes.length === 1) {
    if (textoPuro(intro)) abas.combate.blocos.push({ titulo: 'Descrição', html: intro, classe: '' })
  } else if (textoPuro(intro)) {
    abas.sobre.blocos.push({ titulo: 'Sobre', html: intro, classe: 'lore' })
  }
  const habilidades = []
  for (let i = 1; i < partes.length; i += 2) {
    const titulo = textoPuro(partes[i])
    const corpo = partes[i + 1] ?? ''
    const k = chave(titulo)
    const aba = ABA_DA_SECAO[k] ?? 'sobre'
    if (k === 'habilidades') {
      let atual = null
      const soltos = []
      for (const b of blocos(corpo)) {
        const m = b.match(/^<p[^>]*>\s*<strong class="ability">([\s\S]*?)<\/strong>([\s\S]*)<\/p>$/i)
        if (m) {
          let nome = textoPuro(m[1])
          let so = null
          nome = nome.replace(/\s*\(((?:Cp|B|Cm)(?:\s*,\s*(?:Cp|B|Cm))*)\)\s*$/, (_x, s) => { so = s.split(/\s*,\s*/).map((x) => SIGLA[x]); return '' })
          atual = { nome, so, bruto: b, partes: [`<p>${m[2].trim()}</p>`] }
          habilidades.push(atual)
        } else if (atual) { atual.partes.push(b); atual.bruto += b } else soltos.push(b)
      }
      if (soltos.length) abas.combate.blocos.unshift({ titulo, html: soltos.join(''), classe: '' })
    } else {
      abas[aba].blocos.push({ titulo, html: corpo, classe: CLASSE_DA_SECAO[k] ?? '' })
    }
  }
  abas.combate.habilidades = habilidades.map((h, i) => {
    const txt = textoPuro(h.partes.join(' '))
    const inativa = !!(h.so && classe && !h.so.includes(classe))
    return {
      i, nome: h.nome, bruto: h.bruto,
      img: iconeDoItem({ name: h.nome }) ?? `${estado.base}/assets/icones/pata.svg`,
      texto: realcar(h.partes.join('')),
      freq: frequencia(txt),
      ataque: fazAtaque(txt),
      so: h.so ? `Só ${h.so.map((c) => CLASSES[c]?.nome).filter(Boolean).join(', ')}` : '',
      inativa,
    }
  })
  // Vulnerabilidades em destaque logo depois das Habilidades; texto realçado também nos blocos de combate.
  for (const a of ABAS) for (const b of abas[a].blocos) b.html = a === 'combate' ? realcar(b.html) : b.html
  for (const a of ABAS) abas[a].cheia = !!(abas[a].habilidades.length || abas[a].blocos.length)
  return { abas, faixa, fonte, habilidades: abas.combate.habilidades }
}

/** Monta os dados que os modelos da ficha usam (separado para dar para testar fora do Foundry). */
export function contextoAdversario(s, { classe, ativos, descricao }) {
  const tipo = s.type || 'creature'
  const cmax = Math.max(1, s.courage?.max ?? 1)
  const cval = s.courage?.value ?? 0
  const dado = DADOS[s.dreadDie] ?? DADOS.d6
  const lido = lerDescricao(descricao, classe)
  const cl = CLASSES[s.class]
  return {
    tipo: { id: tipo, nome: TIPOS[tipo]?.nome ?? tipo, cor: TIPOS[tipo]?.cor ?? '#6B4A26' },
    classe: cl ? { ...cl, pips: Array.from({ length: 3 }, (_, i) => ({ cheio: i < cl.n })) } : null,
    temClasse: COM_NEGOCIAR.includes(tipo),
    temCoragem: COM_CORAGEM.includes(tipo),
    rolarCoragem: COM_CORAGEM.includes(tipo) && tipo !== 'hero',
    temDefesa: tipo !== 'creeper',
    negociar: COM_NEGOCIAR.includes(tipo) ? { rotulo: tipo === 'critter' ? 'Domar' : 'Negociar', valor: s.parley || '—' } : null,
    coragemPct: `${Math.round(Math.min(Math.max(cval / cmax, 0), 1) * 100)}%`,
    dadoPavor: { contorno: dado[0], linhas: dado[1] },
    pavorTexto: [s.dreadDie || '—', s.dreadMod ? `${s.dreadMod > 0 ? '+' : '−'}${Math.abs(s.dreadMod)}` : ''].join(''),
    ataque: sinal(s.attack), defesa: sinal(s.defense), brio: sinal(s.skills?.mettle),
    palavras: s.keywords ?? [],
    condicoes: ativos,
    faixa: lido.faixa, fonte: lido.fonte,
    abas: lido.abas,
    habilidades: lido.habilidades,
  }
}

function criarClasse(Base) {
  return class FichaAdversarioIlustrada extends Base {
    static DEFAULT_OPTIONS = {
      classes: [CLASSE_FICHA, CLASSE_ADV],
      position: { width: 1040, height: 860 },
      window: { resizable: true },
      actions: {
        eemCoragem: FichaAdversarioIlustrada.#coragem,
        eemCondicao: FichaAdversarioIlustrada.#condicao,
        eemCondAlvo: FichaAdversarioIlustrada.#condicaoNoAlvo,
        eemRolar: FichaAdversarioIlustrada.#rolar,
        eemChat: FichaAdversarioIlustrada.#aoChat,
        eemTexto: FichaAdversarioIlustrada.#texto,
      },
    }

    static PARTS = {
      lateral: { template: tpl('ficha-adv/lateral.hbs') },
      cabecalho: { template: tpl('ficha-adv/cabecalho.hbs') },
      tabs: { template: tpl('ficha/abas.hbs') },
      combate: { template: tpl('ficha-adv/secoes.hbs'), scrollable: [''] },
      social: { template: tpl('ficha-adv/secoes.hbs'), scrollable: [''] },
      sobre: { template: tpl('ficha-adv/secoes.hbs'), scrollable: [''] },
      main: { template: 'systems/land-of-eem-rpg/templates/sheets/adversary/v2/main_tab.hbs', scrollable: [''] },
      effects: { template: 'systems/land-of-eem-rpg/templates/sheets/player/v2/effects_tab.hbs', scrollable: [''] },
    }

    static TABS = {
      sheet: {
        tabs: [
          { id: 'combate', group: 'sheet', label: 'Combate' },
          { id: 'social', group: 'sheet', label: 'Social' },
          { id: 'sobre', group: 'sheet', label: 'Sobre' },
          { id: 'main', group: 'sheet', label: 'Texto' },
        ],
        initial: 'combate',
      },
    }

    async _prepareContext(options) {
      const ctx = await super._prepareContext(options)
      const s = this.document.system
      ctx.eem = contextoAdversario(s, {
        classe: s.class,
        ativos: listaCondicoes(this.document.statuses),
        descricao: ctx.system.enrichedDescription ?? s.description,
      })
      ctx.eem.botoes = this.document.isOwner
      // Abas sem conteúdo (ex.: bicho sem Social) somem da navegação.
      for (const a of ABAS) if (!ctx.eem.abas[a].cheia && a !== 'combate' && ctx.tabs?.[a]) {
        if (ctx.tabs[a].active) { this.tabGroups.sheet = 'combate'; ctx.tabs.combate.active = true; ctx.tabs.combate.cssClass = 'active' }
        delete ctx.tabs[a]
      }
      this._eemHabs = ctx.eem.habilidades
      return ctx
    }

    async _preparePartContext(partId, context, options) {
      context = await super._preparePartContext(partId, context, options)
      if (context.tabs?.[partId]) context.tab = context.tabs[partId]
      if (ABAS.includes(partId)) context.aba = context.eem.abas[partId]
      return context
    }

    async _onRender(context, options) {
      await super._onRender(context, options)
      this.element.dataset.theme = 'default'
      this.element.dataset.eemTipo = context.eem.tipo.id
    }

    static async #coragem(event, target) {
      event.preventDefault()
      const c = this.document.system.courage
      const delta = parseInt(target.dataset.delta) * (event.shiftKey ? 5 : 1)
      await this.document.update({ 'system.courage.value': Math.clamp((c.value ?? 0) + delta, 0, c.max ?? 99) })
    }

    static async #condicao(event, target) {
      event.preventDefault()
      await this.document.toggleStatusEffect(target.dataset.status)
    }

    /** Condição citada numa habilidade: aplica nos alvos marcados; sem alvo, mostra a regra no chat. */
    static async #condicaoNoAlvo(event, target) {
      event.preventDefault()
      const id = target.dataset.status
      const alvos = [...game.user.targets].map((t) => t.actor).filter(Boolean)
      if (!alvos.length) {
        const titulo = CONDICOES[id] ?? game.i18n.localize(`EEM.${id}`)
        return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: this.document }), content: `<h4>${titulo}</h4>${game.i18n.localize(`EEM.${id}Description`)}` })
      }
      for (const a of alvos) await a.toggleStatusEffect(id, { active: true })
      ui.notifications.info(`${CONDICOES[id] ?? id}: ${alvos.map((a) => a.name).join(', ')}`)
    }

    static async #rolar(event, target) {
      event.preventDefault()
      const hab = this._eemHabs?.[target.closest('[data-hab]')?.dataset.hab]
      const roll = await new Roll(target.dataset.formula).evaluate()
      await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: this.document }), flavor: hab ? `${this.document.name}: ${hab.nome}` : this.document.name })
    }

    /** Mostra a habilidade no chat (respeita o modo de rolagem escolhido: público, só GM...). */
    static async #aoChat(event, target) {
      event.preventDefault()
      const hab = this._eemHabs?.[target.closest('[data-hab]')?.dataset.hab]
      if (!hab) return
      const corpo = hab.bruto.replace(/^<p[^>]*>\s*<strong class="ability">[\s\S]*?<\/strong>/i, '<p>')
      const content = `<div class="eem-chat-adv"><header><img src="${hab.img}" alt=""><div><h3>${esc(hab.nome)}</h3><small>${esc(this.document.name)}</small></div></header>${corpo}</div>`
      const dados = { speaker: ChatMessage.getSpeaker({ actor: this.document }), content }
      for (const [k, f] of [['messageMode', 'applyMode'], ['rollMode', 'applyRollMode']]) {
        if (typeof ChatMessage[f] !== 'function') continue
        try { ChatMessage[f](dados, game.settings.get('core', k)); break } catch { /* configuração com outro nome nesta versão */ }
      }
      await ChatMessage.create(dados)
    }

    static #texto(event, target) {
      if (event.target.closest('a[href], a.content-link, a.inline-roll, a[data-action], button')) return
      target.closest('.eem-carta-txt')?.classList.toggle('aberta')
    }
  }
}

let registrada = null
/** Registra a ficha ilustrada como opção de ficha para adversários (não vira padrão sozinha). */
export function registrarFichaAdversario() {
  if (registrada) return registrada
  const lista = CONFIG.Actor.sheetClasses?.adversary ?? {}
  const Base = lista['land-of-eem-rpg.LandOfEemAdversarySheetV2']?.cls ?? Object.values(lista).find((e) => e?.cls?.name === 'LandOfEemAdversarySheetV2')?.cls
  if (!Base) return null // na v14 as fichas registradas no init só entram em CONFIG depois; tentamos de novo no setup/ready
  registrada = criarClasse(Base)
  foundry.applications.apps.DocumentSheetConfig.registerSheet(Actor, ID, registrada, {
    types: ['adversary'], makeDefault: false, label: 'Ficha ilustrada (Eem)',
  })
  return registrada
}
