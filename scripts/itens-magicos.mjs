// Itens Mágicos (Magic Item Compendium): sorteio 1d400 ou por tipo, catálogo, chat e entrega ao PJ.
import { ID, tpl, estado, dadosItem } from './util.mjs'

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api
const { TextEditor } = foundry.applications.ux

/** Grupo de cor de cada tipo (a cor do cartão). */
const GRUPO = {
  'Bladed Weapons': 'arma', 'Blunt Weapons': 'arma', 'Flexible Weapons': 'arma', 'Polearms': 'arma', 'Ranged Weapons': 'arma',
  'Chest Armor': 'armadura', 'Shields': 'armadura', 'Mount Armor': 'armadura',
  'Belts': 'roupa', 'Cloaks & Capes': 'roupa', 'Footwear': 'roupa', 'Gloves': 'roupa', 'Headwear': 'roupa', 'Legwear': 'roupa', 'Robes & Shirts': 'roupa',
  'Alchemicals': 'consumo', 'Food & Drink': 'consumo',
  'Jewelry': 'joia', 'Trinkets': 'joia',
  'Tools': 'ferramenta', 'Containers': 'ferramenta', 'Musical Instruments': 'ferramenta',
  'Pets & Personalities': 'mascote',
}

let cache = null
export async function dadosItensMagicos() {
  if (cache) return cache
  let txt = await (await fetch(`${estado.base}/data/itens-magicos.json`)).text()
  if (estado.dev) txt = txt.replaceAll(`modules/${ID}/assets`, `${estado.base}/assets`)
  cache = JSON.parse(txt)
  cache.porN = new Map(cache.itens.map((i) => [i.n, i]))
  return cache
}

const espacos = (e) => (e === '-' || e === '' ? '' : `${e} Espaço${e === '1' || e === '0' ? '' : 's'}`)

/**
 * Sorteia um item mágico. Sem tipo: 1d4 escolhe a centena e 1d100 o item (1d400 do livro).
 * Com tipo: 1dN da coluna do tipo. Itens amaldiçoados podem ser descartados (rola de novo).
 */
export async function sortearItemMagico({ tipo = '', amaldicoados = true, mostrarDados = true } = {}) {
  const d = await dadosItensMagicos()
  const pool = tipo ? d.itens.filter((i) => i.tipo === tipo) : d.itens
  const descartados = []
  for (let t = 0; t < 60; t++) {
    let roll, item, texto
    if (!tipo) {
      roll = await new Roll('(1d4 - 1) * 100 + 1d100').evaluate()
      const [a, b] = roll.dice.map((x) => x.total)
      item = d.porN.get(roll.total)
      texto = `1d4: ${a} · 1d100: ${b} → ${roll.total}`
    } else {
      roll = await new Roll(`1d${pool.length}`).evaluate()
      item = pool.find((i) => i.dx === roll.total)
      texto = `1d${pool.length}: ${roll.total}`
    }
    if (mostrarDados && game.dice3d) game.dice3d.showForRoll(roll, game.user, true).catch(() => null)
    if (!item) continue
    if (!amaldicoados && item.amaldicoado) { descartados.push(item.nome); continue }
    return { item, texto, descartados }
  }
  throw new Error('Nenhum item encontrado.')
}

async function descricao(item) {
  const doc = await dadosItem(item.uuid)
  let h = doc?.system?.description ?? `<p>${foundry.utils.escapeHTML(item.prop)}</p><blockquote class="eem-im-historia"><p><em>${foundry.utils.escapeHTML(item.historia)}</em></p></blockquote>`
  h = h.replace(/<p class="eem-im-meta">.*?<\/p>/, '')
  return TextEditor.implementation.enrichHTML(h)
}

function rotuloTipo(item, cats) {
  return cats[item.tipo]?.nome + (item.sub ? ` (${item.sub})` : '')
}

/** Cartão no chat, respeitando o modo de rolagem atual. */
export async function itemMagicoNoChat(item, texto = '') {
  const d = await dadosItensMagicos()
  const meta = [rotuloTipo(item, d.categorias), espacos(item.espacos), item.amaldicoado ? '<strong>Amaldiçoado</strong>' : '', texto].filter(Boolean).join(' · ')
  const corpo = await descricao(item)
  const link = await TextEditor.implementation.enrichHTML(`@UUID[${item.uuid}]{${item.nome}}`)
  const content = `<div class="eem-cartao eem-im-chat" data-grupo="${GRUPO[item.tipo]}"><h3><img src="${item.img}" alt=""> ${link}</h3><p class="eem-im-meta">${meta}</p>${corpo}</div>`
  const data = { content, speaker: { alias: 'Item Mágico' } }
  try {
    const modo = game.settings.get('core', 'rollMode')
    if (ChatMessage.applyMode) ChatMessage.applyMode(data, modo)
    else ChatMessage.applyRollMode(data, modo)
  } catch (err) { console.warn(ID, err) }
  return ChatMessage.create(data)
}

/** Cria o item na ficha do personagem (a partir do compêndio). */
export async function darItemMagico(item, actor) {
  if (!actor) return ui.notifications.warn('Escolha um personagem para receber o item.')
  if (!actor.isOwner) return ui.notifications.warn(`Você não pode editar ${actor.name}.`)
  const obj = await dadosItem(item.uuid)
  if (!obj) return ui.notifications.error(`Item não encontrado: ${item.nome}`)
  delete obj._id
  obj.folder = null
  obj._stats = { ...(obj._stats ?? {}), compendiumSource: item.uuid }
  await actor.createEmbeddedDocuments('Item', [obj])
  ui.notifications.info(`${item.nome} foi para o inventário de ${actor.name}.`)
}

export class SorteioItemMagico extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: 'eem-itens-magicos',
    classes: ['eem-patreon', 'eem-im'],
    window: { title: 'Itens Mágicos', icon: 'fas fa-gem', resizable: true },
    position: { width: 820, height: 680 },
    actions: {
      sortear: SorteioItemMagico.#sortear,
      aba: SorteioItemMagico.#aba,
      chat: SorteioItemMagico.#chat,
      dar: SorteioItemMagico.#dar,
      abrir: SorteioItemMagico.#abrir,
      rerolar: SorteioItemMagico.#rerolar,
      remover: SorteioItemMagico.#remover,
      limpar: SorteioItemMagico.#limpar,
      ver: SorteioItemMagico.#ver,
    },
  }

  static get PARTS() {
    return { corpo: { template: tpl('itens-magicos.hbs'), scrollable: ['.eem-im-resultados', '.eem-im-catalogo'] } }
  }

  opcoes = { tipo: '', amaldicoados: true, quantidade: 1, ator: '', aba: 'sorteio', busca: '', filtro: '' }
  resultados = []

  async _prepareContext() {
    const d = await dadosItensMagicos()
    const o = this.opcoes
    const cats = Object.entries(d.categorias).map(([id, c]) => ({ id, nome: c.nome, dado: c.dado, sel: id === o.tipo, selFiltro: id === o.filtro }))
      .sort((a, b) => a.nome.localeCompare(b.nome))
    const pjs = game.actors.filter((a) => a.type === 'player' && a.isOwner).map((a) => ({ id: a.id, nome: a.name, sel: a.id === o.ator }))
    if (!o.ator && pjs.length) { o.ator = pjs[0].id; pjs[0].sel = true }
    const resultados = []
    for (const [i, r] of this.resultados.entries()) {
      r.html ??= await descricao(r.item)
      resultados.push({
        i, ...r.item, tipoNome: rotuloTipo(r.item, d.categorias), grupo: GRUPO[r.item.tipo], esp: espacos(r.item.espacos),
        texto: r.texto, html: r.html, descartados: r.descartados?.join(', '),
      })
    }
    const busca = o.busca.trim().toLowerCase()
    const catalogo = o.aba === 'catalogo'
      ? d.itens.filter((i) => (!o.filtro || i.tipo === o.filtro) && (!busca || `${i.nome} ${i.prop}`.toLowerCase().includes(busca)))
        .map((i) => ({ ...i, tipoNome: rotuloTipo(i, d.categorias), grupo: GRUPO[i.tipo], faixa: o.filtro ? i.dx : i.n }))
      : []
    return {
      o, cats, pjs, resultados, catalogo, total: d.itens.length,
      dado: o.tipo ? `1d${d.categorias[o.tipo].dado}` : '1d400',
      sorteio: o.aba === 'sorteio', isGM: game.user.isGM,
    }
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts)
    const el = this.element
    const ler = (sel, k, conv = (v) => v, rerender = true) => el.querySelector(sel)?.addEventListener('change', (ev) => {
      this.opcoes[k] = conv(ev.currentTarget.type === 'checkbox' ? ev.currentTarget.checked : ev.currentTarget.value)
      if (rerender) this.render()
    })
    ler('[name=tipo]', 'tipo')
    ler('[name=amaldicoados]', 'amaldicoados', Boolean, false)
    ler('[name=quantidade]', 'quantidade', (v) => Math.clamp(Number(v) || 1, 1, 6), false)
    ler('[name=ator]', 'ator', String, false)
    ler('[name=filtro]', 'filtro')
    const busca = el.querySelector('[name=busca]')
    if (busca) {
      let t
      busca.addEventListener('input', (ev) => {
        clearTimeout(t)
        t = setTimeout(async () => {
          this.opcoes.busca = ev.target.value
          await this.render()
          const b = this.element.querySelector('[name=busca]')
          b?.focus(); b?.setSelectionRange(b.value.length, b.value.length)
        }, 250)
      })
    }
  }

  static async #sortear() {
    const o = this.opcoes
    try {
      const novos = []
      for (let i = 0; i < o.quantidade; i++) novos.push({ ...(await sortearItemMagico({ tipo: o.tipo, amaldicoados: o.amaldicoados })), porTipo: !!o.tipo })
      this.resultados = [...novos, ...this.resultados].slice(0, 30)
      o.aba = 'sorteio'
      this.render()
    } catch (err) { ui.notifications.error(err.message) }
  }

  static #aba(_e, el) { this.opcoes.aba = el.dataset.aba; this.render() }
  static #r(el) { return this.resultados[Number(el.closest('[data-i]')?.dataset.i)] }
  static #chat(_e, el) { const r = SorteioItemMagico.#r.call(this, el); if (r) itemMagicoNoChat(r.item, r.texto) }
  static #dar(_e, el) {
    const r = SorteioItemMagico.#r.call(this, el)
    if (r) darItemMagico(r.item, game.actors.get(this.element.querySelector('[name=ator]')?.value || this.opcoes.ator))
  }

  static async #abrir(_e, el) {
    const r = SorteioItemMagico.#r.call(this, el)
    const doc = r && await fromUuid(r.item.uuid).catch(() => null)
    if (doc) doc.sheet.render(true)
    else ui.notifications.warn('O compêndio de Itens Mágicos não está disponível.')
  }

  static async #rerolar(_e, el) {
    const i = Number(el.closest('[data-i]')?.dataset.i)
    const velho = this.resultados[i]
    if (!velho) return
    const tipo = velho.porTipo ? velho.item.tipo : this.opcoes.tipo
    this.resultados[i] = { ...(await sortearItemMagico({ tipo, amaldicoados: this.opcoes.amaldicoados })), porTipo: !!tipo }
    this.render()
  }

  static #remover(_e, el) { this.resultados.splice(Number(el.closest('[data-i]')?.dataset.i), 1); this.render() }
  static #limpar() { this.resultados = []; this.render() }

  static async #ver(_e, el) {
    const d = await dadosItensMagicos()
    const item = d.porN.get(Number(el.dataset.n))
    if (!item) return
    this.resultados.unshift({ item, texto: 'escolhido no catálogo' })
    this.opcoes.aba = 'sorteio'
    this.render()
  }
}

export const abrirItensMagicos = () => {
  const app = foundry.applications.instances.get('eem-itens-magicos') ?? new SorteioItemMagico()
  return app.render({ force: true })
}
