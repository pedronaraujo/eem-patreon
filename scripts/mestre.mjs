// Ferramentas do Mestre: nova sessão, tabelas rápidas, palavras rúnicas do Wizard.
import { ID, tpl, estado, tabelaPorChave, lerFlag, gravarFlag } from './util.mjs'
import { zerarUsos, autoDe, usarItem, rolarTabela } from './automacao.mjs'
import { gerarCovil, pungeonSala, pungeonChave } from './geradores.mjs'
import { abrirItensMagicos } from './itens-magicos.mjs'

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api
const { renderTemplate } = foundry.applications.handlebars

const RAPIDAS = [
  ['bencaos', 'Bênção', 'fa-hand-sparkles'], ['alquimia', 'Receita Alquímica', 'fa-flask'],
  ['feiticos', 'Feitiço', 'fa-hat-wizard'], ['maldicoes', 'Maldição', 'fa-skull-crossbones'],
  ['mutacoes', 'Mutação', 'fa-dna'], ['mundano', 'Item Mundano', 'fa-box-open'], ['itens-magicos', 'Item Mágico', 'fa-gem'],
  ['pnj', 'PNJ Aleatório', 'fa-user'], ['intruso', 'Reação do Intruso', 'fa-person-walking'],
]

/** Começo de sessão: zera usos e rola o que as habilidades pedem no início da sessão. */
export async function novaSessao({ rolarInicio = true } = {}) {
  if (!game.user.isGM) return ui.notifications.warn('Só o Mestre pode iniciar uma nova sessão.')
  const pjs = game.actors.filter((a) => a.type === 'player')
  await zerarUsos(pjs, { sessao: true, combate: true })
  const inicio = []
  if (rolarInicio) {
    for (const actor of pjs) {
      for (const item of actor.items) {
        const a = autoDe(item)
        if (a?.inicio_sessao || a?.uso === 'inicio_sessao') inicio.push(item)
      }
    }
  }
  await ChatMessage.create({
    content: `<div class="eem-cartao"><h3><i class="fas fa-sun"></i> Nova sessão</h3><p>Usos de sessão e de Combate zerados para ${pjs.map((a) => a.name).join(', ') || 'nenhum PJ'}.</p>${inicio.length ? `<p>Habilidades de início de sessão:</p><ul>${inicio.map((i) => `<li><a data-eem-usar="${i.uuid}">${i.actor.name}: ${i.name}</a></li>`).join('')}</ul>` : ''}</div>`,
  })
}

export class PainelMestre extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: 'eem-painel-mestre',
    classes: ['eem-patreon', 'eem-painel'],
    window: { title: 'Ferramentas do Mestre (Eem)', icon: 'fas fa-hat-wizard', resizable: true },
    position: { width: 460, height: 'auto' },
    actions: {
      novaSessao: () => novaSessao(),
      rolarRapida: (_e, el) => rolarTabela(el.dataset.chave),
      abrirTabela: (_e, el) => tabelaPorChave(el.dataset.chave).then((t) => t?.sheet.render(true)),
      criacao: PainelMestre.#criacao,
      gerarCovil: () => gerarCovil(),
      pungeonSala: () => pungeonSala(),
      pungeonChave: () => pungeonChave(),
      itensMagicos: () => abrirItensMagicos(),
      abrirDiario: (_e, el) => fromUuid(el.dataset.uuid).then((d) => d?.sheet.render(true)),
    },
  }

  static get PARTS() {
    return { corpo: { template: tpl('painel-mestre.hbs') } }
  }

  async _prepareContext() {
    const extras = (estado.api.dados?.ferramentas ?? [])
    return {
      rapidas: RAPIDAS.map(([chave, nome, icone]) => ({ chave, nome, icone })),
      extras,
      pjs: game.actors.filter((a) => a.type === 'player').map((a) => ({ id: a.id, nome: a.name })),
    }
  }

  static async #criacao(_e, el) {
    const actor = game.actors.get(el.closest('[data-actor]')?.querySelector('select')?.value)
    if (actor) estado.api.abrirCriacao(actor)
    else {
      const novo = await Actor.create({ name: 'Novo Personagem', type: 'player' })
      estado.api.abrirCriacao(novo)
    }
  }
}

/** Palavras rúnicas do Wizard: rolar 4, escolher 2 ou escolher 1 e rolar 2. */
export async function rolarRunas(chave, msg) {
  const item = await fromUuid(lerFlag(msg, 'item') ?? '')
  const tabs = estado.api.dados?.classes.find((c) => c.id === 'wizard')?.tabelas ?? {}
  const extra2 = chave === 'inicial_extra2'
  const tabela = await fromUuid(tabs[`runas-${extra2 ? 'inicial' : chave}`] ?? '')
  if (!tabela) return ui.notifications.warn('Tabela de palavras rúnicas não encontrada.')
  const palavras = tabela.results.contents.map((r) => r.description?.replace(/<[^>]+>/g, '') || r.name)
  const sortear = (n, fora = []) => {
    const pool = palavras.filter((p) => !fora.includes(p))
    const out = []
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
    return out
  }
  let escolhidas
  if (extra2) escolhidas = sortear(2)
  else {
    const content = await renderTemplate(tpl('dialogo-runas.hbs'), { palavras })
    const r = await DialogV2.prompt({
      window: { title: `Palavras rúnicas (${tabela.name})` }, content, rejectClose: false,
      ok: { label: 'Confirmar', callback: (_e, b) => new foundry.applications.ux.FormDataExtended(b.form).object },
    })
    if (!r) return
    const marcadas = palavras.filter((_, i) => r[`p${i}`])
    if (r.metodo === 'rolar4') escolhidas = sortear(4)
    else if (r.metodo === 'escolher2') escolhidas = marcadas.slice(0, 2)
    else escolhidas = [...marcadas.slice(0, 1), ...sortear(2, marcadas.slice(0, 1))]
  }
  if (item?.isOwner) {
    const antigas = lerFlag(item, 'palavras') ?? []
    await gravarFlag(item, 'palavras', [...new Set([...antigas, ...escolhidas])])
  }
  return ChatMessage.create({
    speaker: msg?.speaker,
    content: `<div class="eem-cartao"><h3><i class="fas fa-scroll"></i> Palavras rúnicas</h3><p>${escolhidas.map((p) => `<span class="eem-tag">${p}</span>`).join(' ')}</p>${item ? `<p><small>Anotadas em ${item.name}.</small></p>` : ''}</div>`,
  })
}
