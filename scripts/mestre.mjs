// Ferramentas do Mestre: nova sessão, tabelas rápidas, palavras rúnicas do Mago.
import { ID, tpl, estado, tabelaPorChave, lerFlag, gravarFlag, icone, cartaoChat } from './util.mjs'
import { comJanela } from './janela.mjs'
import { zerarUsos, autoDe, usarItem, rolarTabela } from './automacao.mjs'
import { gerarCovil, pungeonSala, pungeonChave } from './geradores.mjs'
import { abrirItensMagicos } from './itens-magicos.mjs'

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api
const esc = (x) => foundry.utils.escapeHTML(String(x ?? ''))
const { renderTemplate } = foundry.applications.handlebars

const RAPIDAS = [
  ['bencaos', 'Bênção', 'protecao'], ['maldicoes', 'Maldição', 'maldicao'], ['mutacoes', 'Mutação', 'metamorfose'],
  ['feiticos', 'Feitiço', 'varinha'], ['alquimia', 'Receita Alquímica', 'pocao'], ['mundano', 'Item Mundano', 'mochila'],
  ['itens-magicos', 'Item Mágico', 'gema'], ['pnj', 'PNJ Aleatório', 'mascara'], ['intruso', 'Reação do Intruso', 'pegadas'],
]
const apiDe = (id) => { const m = game.modules.get(id); return m?.active ? m.api : null }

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
    content: cartaoChat({
      img: icone('sol'), titulo: 'Nova sessão', cor: 'gema', sub: pjs.length ? 'Usos devolvidos a todos' : 'Nenhum personagem no mundo',
      corpo: inicio.length
        ? `<p>Habilidades que rolam no começo:</p><div class="eem-botoes coluna">${inicio.map((i) => `<button type="button" class="eem-bt" data-eem-usar="${i.uuid}">${esc(i.actor.name)}: ${esc(i.name)}</button>`).join('')}</div>`
        : `<p>${pjs.map((a) => esc(a.name)).join(', ') || 'Crie um personagem no painel do Mestre'}.</p>`,
    }),
  })
}

export class PainelMestre extends comJanela(HandlebarsApplicationMixin(ApplicationV2)) {
  static DEFAULT_OPTIONS = {
    id: 'eem-painel-mestre',
    classes: ['eem-patreon', 'eem-livro', 'eem-painel'],
    window: { title: 'Ferramentas do Mestre', icon: 'fas fa-hat-wizard', resizable: true },
    position: { width: 640, height: 'auto' },
    actions: {
      novaSessao: () => novaSessao(),
      rolarRapida: (_e, el) => rolarTabela(el.dataset.chave),
      abrirTabela: (_e, el) => tabelaPorChave(el.dataset.chave).then((t) => t?.sheet.render(true)),
      subir: function () { const a = this.ator; if (a) estado.api.subirNivel(a) },
      refazer: function () { const a = this.ator; if (a) estado.api.abrirCriacao(a) },
      criarNovo: async () => estado.api.abrirCriacao(await Actor.create({ name: 'Novo Personagem', type: 'player' })),
      bestiario: () => apiDe('eem-bestiario-ptbr')?.abrir?.(),
      mestreClaude: () => apiDe('eem-mestre-claude')?.abrir?.(),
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

  get ator() { return game.actors.get(this.element.querySelector('[data-actor] select')?.value) }

  async _prepareContext() {
    const diario = (nome) => estado.api.dados?.ferramentas?.find((f) => f.acao === 'abrirDiario' && f.nome === nome)?.uuid
    const abrir = [
      apiDe('eem-bestiario-ptbr')?.abrir && { acao: 'bestiario', nome: 'Bestiário', sub: 'Adversários por terreno e Nível', icone: 'pata' },
      { acao: 'itensMagicos', nome: 'Itens Mágicos', sub: 'Sorteio e catálogo', icone: 'gema' },
      { acao: 'gerarCovil', nome: 'Gerar Covil', sub: 'Salas, chefe e tesouro', icone: 'porta_masmorra' },
      { acao: 'abrirDiario', nome: 'Tabelas do Covil', sub: 'Diário do gerador', icone: 'pergaminho', uuid: diario('Gerador de Covis') },
      apiDe('eem-mestre-claude')?.abrir && { acao: 'mestreClaude', nome: 'Mestre Claude', sub: 'Narração da mesa', icone: 'bola_cristal' },
    ]
    const grupo = (nome, colunas, itens) => ({ nome, colunas, itens: itens.filter((i) => i && (i.acao !== 'abrirDiario' || i.uuid)).map((i) => ({ ...i, img: icone(i.icone) })) })
    return {
      sol: icone('sol'),
      grupos: [
        grupo('Abrir', 2, abrir),
        grupo('Rolar no chat', 3, RAPIDAS.map(([chave, nome, ic]) => ({ acao: 'rolarRapida', chave, nome, icone: ic }))),
        grupo('A Busca da Trocadilmorra', 3, [
          { acao: 'pungeonSala', nome: 'Nova Sala', icone: 'portal' }, { acao: 'pungeonChave', nome: 'Chaves', icone: 'chave' },
          { acao: 'abrirDiario', nome: 'Regras', icone: 'livro_aberto', uuid: diario('A Busca da Trocadilmorra') },
        ]),
      ],
      pjs: game.actors.filter((a) => a.type === 'player').map((a) => ({ id: a.id, nome: a.name, nivel: a.system.level ?? 1 })),
    }
  }
}

/** Palavras rúnicas do Mago: rolar 4, escolher 2 ou escolher 1 e rolar 2. */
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
      classes: ['eem-livro'], position: { width: 520 }, window: { title: `Palavras rúnicas: ${tabela.name}`, icon: 'fas fa-scroll' }, content, rejectClose: false,
      ok: { label: 'Tirar as palavras', callback: (_e, b) => new foundry.applications.ux.FormDataExtended(b.form).object },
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
    content: cartaoChat({
      img: icone('runa'), titulo: 'Palavras rúnicas', cor: 'amora', sub: item ? `Anotadas em ${esc(item.name)}` : '',
      corpo: `<div class="eem-tags">${escolhidas.map((p) => `<span>${p}</span>`).join('')}</div>`,
    }),
  })
}
