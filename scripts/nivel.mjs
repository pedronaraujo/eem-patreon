// Subir de Nível: novas Habilidades, Aprimorar uma Habilidade anterior, Profissões e custo de XP.
import { ID, tpl, estado, dadosItem, lerFlag, gravarFlag, imagemDe, carregarImagens, cartaoChat, icone } from './util.mjs'
import { comJanela } from './janela.mjs'

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api
export const CUSTO_XP = { 2: 4, 3: 8, 4: 12, 5: 16, 6: 20, 7: 25, 8: 35, 9: 45, 10: 60 }

export function classeDoAtor(actor) {
  const dados = estado.api.dados
  const id = lerFlag(actor, 'criacao')?.classe
  // fichas com Classe Dupla guardam "Bardo (Estudante da Academia de Masmorreiros)"
  const nome = (actor.system.class ?? '').replace(/\s*\(.*\)\s*$/, '').trim().toLowerCase()
  return dados.classes.find((c) => c.id === id) ?? dados.classes.find((c) => [c.nome, c.nome_pt, c.nome_en].some((n) => n?.toLowerCase() === nome))
}

/** Classe Dupla do personagem (ex.: Estudante da Academia de Masmorreiros), se houver. */
export function classeDuplaDoAtor(actor) {
  const duplas = estado.api.dados.classes_duplas ?? []
  const id = lerFlag(actor, 'criacao')?.dupla
  const nome = (actor.system.class ?? '').toLowerCase()
  return duplas.find((c) => c.id === id) ?? duplas.find((c) => [c.nome, c.nome_en].some((n) => n && nome.includes(n.toLowerCase())))
}

const habsDe = (c, lv) => c.habilidades[lv] ?? c.habilidades[String(lv)] ?? []

export class SubirNivel extends comJanela(HandlebarsApplicationMixin(ApplicationV2)) {
  constructor({ actor, ...opts } = {}) {
    super({ id: `eem-nivel-${actor.id}`, ...opts })
    this.actor = actor
    this.s = { aprimorar: '', trocar: '', profissao: '', descontar: true, extra10: '', dupla: '' }
  }

  static DEFAULT_OPTIONS = {
    classes: ['eem-patreon', 'eem-livro', 'eem-nivel'],
    tag: 'form',
    window: { title: 'Subir de Nível', icon: 'fas fa-arrow-up', resizable: true },
    position: { width: 888, height: 782 },
    actions: {
      confirmar: SubirNivel.#confirmar,
      comprar10: SubirNivel.#comprar10,
      trocar: function (_e, el) { this.s.trocar = this.s.trocar === el.dataset.id ? '' : el.dataset.id; if (!this.s.trocar) this.s.profissao = ''; if (this.s.dupla === this.s.trocar) this.s.dupla = ''; this.render() },
      trocarDupla: function (_e, el) { this.s.dupla = this.s.dupla === el.dataset.id ? '' : el.dataset.id; if (this.s.trocar === this.s.dupla) this.s.trocar = this.s.profissao = ''; this.render() },
    },
  }

  static get PARTS() { return { corpo: { template: tpl('nivel.hbs'), scrollable: ['.eem-lado'] } } }

  get title() { return 'Subir de Nível' }

  profissoesDoAtor() {
    const hist = lerFlag(this.actor, 'profissoes') ?? {}
    for (const p of lerFlag(this.actor, 'criacao')?.profissoes ?? []) hist[p.id] = Math.max(hist[p.id] ?? 0, p.grau)
    for (const i of this.actor.items) {
      const f = i.flags?.[ID]
      if (f?.tipo === 'profissao') hist[f.profissao] = Math.max(hist[f.profissao] ?? 0, f.grau)
    }
    return hist
  }

  /** Próximo grau disponível de cada Profissão (máximo de 3 Profissões). */
  opcoesProfissao() {
    const dados = estado.api.dados
    const hist = this.profissoesDoAtor()
    const n = Object.keys(hist).length
    return dados.profissoes.map((p) => {
      const g = hist[p.id] ?? 0
      if (g >= 3 || (!g && n >= 3)) return null
      const prox = p.graus[g]
      return { id: p.id, nome: p.nome, grau: g + 1, hab: prox, sel: this.s.profissao === p.id }
    }).filter(Boolean)
  }

  candidatosAprimorar(c, nivel) {
    // compara pela origem no compêndio; o nome (atual ou em inglês) vale para fichas antigas
    const chaves = (itens) => new Set(itens.flatMap((i) => [i._stats?.compendiumSource, i.name]).filter(Boolean))
    const naFicha = chaves(this.actor.items.filter((i) => i.type === 'ability'))
    const aprimoradas = chaves(this.actor.items.filter((i) => i.flags?.[ID]?.aprimorada))
    const tem = (lista, h) => [h.uuid, h.nome, h.nome_en].some((k) => k && lista.has(k))
    const d = classeDuplaDoAtor(this.actor)
    const out = []
    for (let lv = 1; lv <= nivel; lv++) {
      for (const h of [...habsDe(c, lv), ...(d ? habsDe(d, lv) : [])]) {
        if (tem(aprimoradas, h)) continue
        out.push({ ...h, lv, naFicha: tem(naFicha, h), sel: this.s.aprimorar === h.uuid })
      }
    }
    // Habilidades de Profissão já tomadas e não aprimoradas
    for (const i of this.actor.items) {
      const f = i.flags?.[ID]
      if (f?.tipo === 'profissao' && !f.aprimorada) {
        const u = i._stats?.compendiumSource
        if (u) out.push({ nome: i.name, uuid: u, lv: 'Profissão', naFicha: true, sel: this.s.aprimorar === u })
      }
    }
    return out
  }

  async _prepareContext() {
    await carregarImagens()
    const actor = this.actor
    const c = classeDoAtor(actor)
    const nivel = actor.system.level ?? 1
    const novo = nivel + 1
    const custo = CUSTO_XP[novo]
    const ctx = { actor, c, nivel, novo, custo, xp: actor.system.xp ?? 0, s: this.s, max: nivel >= 10, sobra: (actor.system.xp ?? 0) - (custo ?? 0), arte: c?.arte ?? actor.img }
    if (!c) return { ...ctx, semClasse: true }
    if (ctx.max) {
      ctx.extra = this.candidatosAprimorar(c, 10).filter((h) => !h.naFicha).map((h) => ({ ...h, sel: this.s.extra10 === h.uuid }))
      ctx.profs = this.opcoesProfissao()
      ctx.podePagar40 = ctx.xp >= 40
      return ctx
    }
    ctx.novas = habsDe(c, novo).map((h) => ({ ...h, img: imagemDe(h.uuid), troca: this.s.trocar === h.id, duplaTroca: this.s.dupla === h.id, sai: [this.s.trocar, this.s.dupla].includes(h.id) }))
    const d = classeDuplaDoAtor(actor)
    if (d) ctx.dupla = { nome: d.nome, hab: habsDe(d, novo).map((h) => ({ ...h, img: imagemDe(h.uuid) }))[0] }
    ctx.candidatos = this.candidatosAprimorar(c, nivel)
    ctx.profs = this.opcoesProfissao()
    ctx.prof = ctx.profs.find((x) => x.sel)
    ctx.podePagar = ctx.xp >= custo
    ctx.nivel5 = novo === 5
    ctx.ok = !!this.s.aprimorar && (!this.s.trocar || !!this.s.profissao) && (!d || !!this.s.dupla)
    return ctx
  }

  async _onRender(ctx, opts) {
    await super._onRender(ctx, opts)
    this.element.querySelectorAll('[data-campo]').forEach((el) => el.addEventListener('change', (ev) => {
      const e = ev.currentTarget
      this.s[e.dataset.campo] = e.type === 'checkbox' ? e.checked : e.value
      this.render()
    }))
  }

  static async #confirmar() {
    const actor = this.actor
    const c = classeDoAtor(actor)
    const nivel = actor.system.level ?? 1
    const novo = nivel + 1
    if (!this.s.aprimorar) return ui.notifications.warn('Escolha uma Habilidade para Aprimorar.')
    const dupla = classeDuplaDoAtor(actor)
    if (dupla && !this.s.dupla) return ui.notifications.warn(`Escolha qual Habilidade a de ${dupla.nome} substitui.`)
    const custo = CUSTO_XP[novo]
    const xp = actor.system.xp ?? 0
    if (this.s.descontar && xp < custo) return ui.notifications.warn(`XP insuficiente: precisa de ${custo}, tem ${xp}.`)

    // 1) Remove Habilidades (de Classe e Profissão) que não estão Aprimoradas, exceto a escolhida
    const remover = []
    let aprNaFicha = null
    for (const i of actor.items) {
      const f = i.flags?.[ID]
      if (i.type !== 'ability' || !f || !['habilidade', 'profissao'].includes(f.tipo)) continue
      const u = i._stats?.compendiumSource
      if (u === this.s.aprimorar) { aprNaFicha = i; continue }
      if (!f.aprimorada) remover.push(i.id)
    }
    if (remover.length) await actor.deleteEmbeddedDocuments('Item', remover)
    const criar = []
    if (aprNaFicha) await gravarFlag(aprNaFicha, 'aprimorada', true)
    else {
      const d = await dadosItem(this.s.aprimorar)
      if (d) { delete d._id; d._stats = { ...(d._stats ?? {}), compendiumSource: this.s.aprimorar }; d.flags[ID].aprimorada = true; criar.push(d) }
    }
    // 2) Habilidades do novo Nível (uma pode virar Profissão)
    const dados = estado.api.dados
    let profGanha = null
    for (const h of habsDe(c, novo)) {
      let u = h.uuid
      if (dupla && this.s.dupla === h.id) u = habsDe(dupla, novo)[0].uuid
      else if (this.s.trocar === h.id && this.s.profissao) {
        const p = dados.profissoes.find((x) => x.id === this.s.profissao)
        const g = (this.profissoesDoAtor()[p.id] ?? 0)
        u = p.graus[g].uuid
        profGanha = { id: p.id, grau: g + 1 }
      }
      const d = await dadosItem(u)
      if (d) { delete d._id; d._stats = { ...(d._stats ?? {}), compendiumSource: u }; d.flags[ID].aprimorada = false; criar.push(d) }
    }
    if (criar.length) await actor.createEmbeddedDocuments('Item', criar)
    const upd = { 'system.level': novo }
    if (this.s.descontar) upd['system.xp'] = xp - custo
    if (profGanha) {
      const hist = { ...(lerFlag(actor, 'profissoes') ?? {}) }
      hist[profGanha.id] = profGanha.grau
      upd[`flags.${ID}.profissoes`] = hist
    }
    await actor.update(upd)
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: cartaoChat({
        img: icone('estrela_magica'), titulo: `${foundry.utils.escapeHTML(actor.name)} chegou ao Nível ${novo}!`, sub: c.nome, cor: 'gema',
        corpo: `<p><b>Novas Habilidades:</b> ${criar.filter((d) => !d.flags[ID].aprimorada).map((d) => d.name).join(', ')}.</p><p><b>Guardou para sempre:</b> ${aprNaFicha?.name ?? criar.find((d) => d.flags[ID].aprimorada)?.name}.</p>${novo === 5 ? '<p>No Nível 5, escolha também um Ideal e um Defeito novos.</p>' : ''}`,
      }),
    })
    this.close()
  }

  /** Nível 10: gastar 40 XP para ganhar uma Habilidade de Nível anterior ou de Profissão. */
  static async #comprar10() {
    const actor = this.actor
    const xp = actor.system.xp ?? 0
    if (xp < 40) return ui.notifications.warn('São necessários 40 XP.')
    let u = this.s.extra10
    let profGanha = null
    if (!u && this.s.profissao) {
      const p = estado.api.dados.profissoes.find((x) => x.id === this.s.profissao)
      const g = this.profissoesDoAtor()[p.id] ?? 0
      u = p.graus[g].uuid
      profGanha = { id: p.id, grau: g + 1 }
    }
    if (!u) return ui.notifications.warn('Escolha uma Habilidade ou uma Profissão.')
    const d = await dadosItem(u)
    delete d._id
    d._stats = { ...(d._stats ?? {}), compendiumSource: u }
    d.flags[ID].aprimorada = true
    await actor.createEmbeddedDocuments('Item', [d])
    const upd = { 'system.xp': xp - 40 }
    if (profGanha) upd[`flags.${ID}.profissoes`] = { ...(lerFlag(actor, 'profissoes') ?? {}), [profGanha.id]: profGanha.grau }
    await actor.update(upd)
    ui.notifications.info(`${actor.name} ganhou ${d.name}.`)
    this.close()
  }
}
