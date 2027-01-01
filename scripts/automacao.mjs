// Automação das Habilidades, Benefícios e Profissões: usos, testes, cartões de chat e botões.
import { dadosItensMagicos, itemMagicoNoChat } from './itens-magicos.mjs'
import { ID, SKILLS, CONDICOES, dadosItem, tabelaPorChave, aplicarComoGM, t, tpl, estado, lerFlag, gravarFlag, icone, cartaoChat, comModoDoChat } from './util.mjs'

const { DialogV2 } = foundry.applications.api
const { renderTemplate } = foundry.applications.handlebars
const TextEditor = foundry.applications.ux.TextEditor.implementation

export const LIMITE = { sessao: 1, sessao2: 2, combate: 1, combate2: 2, cada_sessao: 1 }
export const ROTULO_USO = {
  sessao: 'Uma vez por sessão', sessao2: 'Duas vezes por sessão', combate: 'Uma vez por Combate',
  combate2: 'Duas vezes por Combate', cada_sessao: 'A cada sessão', inicio_sessao: 'No início da sessão',
}
const FAIXAS = [12, 9, 6, 3, 1]
const RESULTADO = {
  1: 'Falha Total', 3: 'Falha com um A Mais', 6: 'Sucesso com uma Reviravolta', 9: 'Sucesso', 12: 'Sucesso Total',
}
const RESULTADO_ATAQUE = {
  1: 'Erro Total', 3: 'Erro com um A Mais', 6: 'Acerto com Contra-ataque', 9: 'Acerto', 12: 'Acerto Crítico',
}

const VOLTA = { sessao: 'Volta na próxima sessão.', combate: 'Volta no próximo Combate.' }
const FAIXA_NUM = [[1, '1–2'], [3, '3–5'], [6, '6–8'], [9, '9–11'], [12, '12+']]
const FAIXA_ROTULO = { teste: ['Falha', 'A Mais', 'Revés', 'Sucesso', 'Total'], ataque: ['Erro', 'A Mais', 'Contra', 'Acerto', 'Crítico'] }
/** Régua do d12 com a faixa que saiu em destaque. */
export const regua = (f, ataque = false) => `<div class="eem-regua" aria-hidden="true">${FAIXA_NUM.map(([n, t], i) => `<span class="${n === f ? 'aqui' : ''}">${t}${n === f ? `<small>${FAIXA_ROTULO[ataque ? 'ataque' : 'teste'][i]}</small>` : ''}</span>`).join('')}</div>`

export const autoDe = (item) => lerFlag(item, 'auto') ?? null
const escopo = (uso) => (uso?.startsWith('combate') ? 'combate' : 'sessao')
const faixa = (total) => FAIXAS.find((f) => total >= f) ?? 1

/** Usos restantes do item (null se não tem limite). */
export function usosRestantes(item) {
  const a = autoDe(item)
  if (!a?.uso || !LIMITE[a.uso]) return null
  const u = lerFlag(item, 'usos') ?? {}
  return Math.max(0, LIMITE[a.uso] - (u[escopo(a.uso)] ?? 0))
}

async function marcarUso(item, a) {
  const u = foundry.utils.deepClone(lerFlag(item, 'usos') ?? {})
  const k = escopo(a.uso)
  u[k] = (u[k] ?? 0) + 1
  if (a.uso_extra) u.extra = (u.extra ?? 0) + 1
  await gravarFlag(item, 'usos', u)
}

/** Zera os usos de sessão (e de combate) de todos os PJs. */
export async function zerarUsos(actors, { sessao = true, combate = true } = {}) {
  for (const actor of actors) {
    const updates = []
    for (const item of actor.items) {
      const u = lerFlag(item, 'usos')
      if (!u) continue
      const novo = { ...u }
      if (sessao) { novo.sessao = 0; novo.extra = 0 }
      if (combate) novo.combate = 0
      updates.push({ _id: item.id, [`flags.${ID}.usos`]: novo })
    }
    if (updates.length) await actor.updateEmbeddedDocuments('Item', updates)
  }
}

/** Diálogo de rolagem: perícia, vantagem, modificadores. */
async function perguntarRolagem(actor, a, { ataque = false } = {}) {
  const pericias = Array.isArray(a.teste) ? a.teste : a.teste ? [a.teste] : []
  const alvo = game.user.targets.first()?.actor
  const content = await renderTemplate(tpl('dialogo-rolagem.hbs'), {
    ataque,
    pericias: pericias.map((p) => ({ id: p, nome: SKILLS[p] ?? p, valor: valorPericia(actor, p) })),
    modificadores: a.modificadores ?? [],
    desvantagem: !!a.desvantagem,
    defesaAlvo: ataque ? (alvo?.system?.defense ?? 0) : 0,
    alvoNome: alvo?.name,
    bonusAtaque: a.bonus_ataque ?? 0,
  })
  return DialogV2.prompt({
    classes: ['eem-livro'],
    position: { width: 480 },
    window: { title: ataque ? 'Ataque' : 'Teste de Perícia', icon: 'fas fa-dice-d20' },
    content,
    ok: {
      label: 'Rolar',
      callback: (_e, button) => {
        const f = new foundry.applications.ux.FormDataExtended(button.form).object
        return f
      },
    },
    rejectClose: false,
  })
}

export function valorPericia(actor, p) {
  if (p === 'treasurehunting') return parseInt(actor.system.treasureHunting) || 0
  return parseInt(actor.system.skills?.[p]) || 0
}

function dadoBase(modo) {
  return { vantagem: '2d12kh', desvantagem: '2d12kl', superior: '3d12kh' }[modo] ?? '1d12'
}

async function rolarTeste(actor, a, opcoes, { ataque = false } = {}) {
  const linhas = []
  let total = 0
  if (ataque) {
    const at = parseInt(actor.system.attack) || 0
    linhas.push({ rotulo: 'Ataque', valor: at })
    total += at
    const def = parseInt(opcoes.defesa) || 0
    if (def) linhas.push({ rotulo: 'Defesa do alvo', valor: def })
    total += def
    if (a.bonus_ataque) { linhas.push({ rotulo: 'Bônus da habilidade', valor: a.bonus_ataque }); total += a.bonus_ataque }
  } else {
    const p = opcoes.pericia ?? (Array.isArray(a.teste) ? a.teste[0] : a.teste)
    const v = valorPericia(actor, p)
    linhas.push({ rotulo: SKILLS[p] ?? p, valor: v })
    total += v
  }
  for (const [i, m] of (a.modificadores ?? []).entries()) {
    if (opcoes[`mod${i}`]) { linhas.push({ rotulo: m.rotulo, valor: m.valor }); total += m.valor }
  }
  const extra = parseInt(opcoes.modificador) || 0
  if (extra) { linhas.push({ rotulo: 'Modificador', valor: extra }); total += extra }
  const mod = Math.clamp(total, -3, 3)
  const roll = await new Roll(`${dadoBase(opcoes.modo)} ${mod < 0 ? '-' : '+'} ${Math.abs(mod)}`).evaluate()
  return { roll, linhas, mod, total: roll.total, faixa: faixa(roll.total), modo: opcoes.modo ?? 'normal' }
}

/** Ponto de entrada: usar uma Habilidade/Benefício com automação. */
export async function usarItem(item, { event = null, semDialogo = false } = {}) {
  const actor = item.actor
  const a = autoDe(item) ?? {}
  if (!actor) return ui.notifications.warn('Arraste o item para um personagem para usar.')
  const rapido = semDialogo || event?.shiftKey

  let gastouPM = false
  const resta = usosRestantes(item)
  if (resta === 0) {
    const podePM = ['sessao', 'sessao2'].includes(a.uso) && (actor.system.qp?.value ?? 0) > 0
    if (podePM) {
      const ok = await DialogV2.confirm({
        classes: ['eem-livro'],
        window: { title: item.name },
        content: `<p>${item.name} já foi usada. Gastar 1 Ponto de Missão para usar de novo?</p>`,
        rejectClose: false,
      })
      if (!ok) return
      await actor.update({ 'system.qp.value': actor.system.qp.value - 1 })
      gastouPM = true
    } else if (!game.user.isGM) {
      return ui.notifications.warn(`${item.name}: sem usos restantes (${ROTULO_USO[a.uso]}).`)
    } else {
      const ok = await DialogV2.confirm({
        classes: ['eem-livro'],
        window: { title: item.name },
        content: `<p>${item.name} não tem usos restantes. Usar mesmo assim (Mestre)?</p>`,
        rejectClose: false,
      })
      if (!ok) return
    }
  }

  let teste = null
  const ataque = !!a.ataque
  if (a.teste || ataque) {
    let op = { modo: a.desvantagem ? 'desvantagem' : 'normal', defesa: game.user.targets.first()?.actor?.system?.defense ?? 0 }
    if (!rapido) {
      op = await perguntarRolagem(actor, a, { ataque })
      if (!op) return
    }
    teste = await rolarTeste(actor, a, op, { ataque })
  }

  if (a.uso && !gastouPM && resta !== 0) await marcarUso(item, a)
  else if (a.uso && resta === 0 && gastouPM) {/* uso extra pago com PM */}

  await postarCartao(item, a, teste, { gastouPM })
}

/** "Cura (1d6)"; sem repetir a fórmula quando o rótulo já a traz ("Business Forecasting (2d12)") ou é um número fixo ("Gastar 5 de Coragem"). */
function rotuloRolagem(rotulo, f) {
  if (String(rotulo).includes(f) || (/^\d+$/.test(f) && String(rotulo).includes(` ${f} `))) return rotulo
  return `${rotulo} (${f})`
}

const COR_ICONE = { 'fa-heart': 'v', 'fa-skull': 'r', 'fa-hand-holding-medical': 'v', 'fa-shield-heart': 'v' }

function botoes(item, a, teste) {
  const actor = item.actor
  const nivel = actor?.system?.level ?? 1
  const out = []
  const f = teste?.faixa ?? 12
  const ok = !teste || !a.alvo_min || teste.total >= a.alvo_min
  const formula = (s) => String(s).replace(/@level|Nível/gi, nivel).replace(/–/g, '-')
  const add = (acao, rotulo, dados = {}, icone = 'fa-dice') => out.push({ acao, rotulo, icone, cor: COR_ICONE[icone] ?? '', dados: JSON.stringify(dados) })

  if (a.ataque && teste && f >= 6) {
    const pav = `1${actor.system.dreadDie || 'd6'}${actor.system.dreadMod ? (actor.system.dreadMod > 0 ? '+' : '') + actor.system.dreadMod : ''}`
    const graze = f < 9 && a.distancia
    add('rolar', graze ? 'Pavor do Tiro de Raspão (1)' : `Rolar Pavor (${pav})`, { formula: graze ? '1' : pav, tipo: 'pavor', vantagem: !!a.vantagem_pavor }, 'fa-skull')
  }
  if (ok) {
    for (const r of a.rolar ?? []) add('rolar', rotuloRolagem(r.rotulo, formula(r.formula)), { formula: formula(r.formula), tipo: r.tipo }, r.tipo?.startsWith('cura') ? 'fa-heart' : r.tipo?.startsWith('pavor') ? 'fa-skull' : 'fa-dice')
    if (a.cura_resultado && teste) add('aplicar', `Curar ${teste.total} de Coragem`, { tipo: 'cura', valor: teste.total }, 'fa-heart')
  }
  const porFaixa = (obj) => {
    if (!obj) return null
    const ks = Object.keys(obj).map(Number).sort((x, y) => y - x)
    if (!teste) return obj[ks[ks.length - 1]] ?? null
    const k = ks.find((k) => teste.total >= k)
    return k !== undefined ? obj[k] : null
  }
  const ca = porFaixa(a.condicao_alvo)
  if (ca) add('condicao', `Aplicar ${CONDICOES[ca] ?? ca} no alvo`, { status: ca, quem: 'alvo' }, 'fa-bolt')
  const cp = porFaixa(a.condicao_propria)
  if (cp) add('condicao', `Ficar ${CONDICOES[cp] ?? cp}`, { status: cp, quem: 'proprio' }, 'fa-bolt')
  if (a.condicao_propria_botao) add('condicao', `Ficar ${CONDICOES[a.condicao_propria_botao] ?? a.condicao_propria_botao}`, { status: a.condicao_propria_botao, quem: 'proprio' }, 'fa-bolt')
  if (ok) {
    const cc = porFaixa(a.curar_condicoes)
    for (const s of cc ?? []) add('curar', `Curar ${CONDICOES[s] ?? s}`, { status: s }, 'fa-hand-holding-medical')
    for (const [lv, ss] of Object.entries(a.curar_condicoes_nivel ?? {})) {
      if (nivel >= Number(lv)) for (const s of ss) add('curar', `Curar ${CONDICOES[s] ?? s}`, { status: s }, 'fa-hand-holding-medical')
    }
    for (const e of a.efeitos_alvo ?? []) add('efeito', e.rotulo, { efeito: e, quem: 'alvo' }, 'fa-wand-sparkles')
    for (const e of [].concat(a.efeito_proprio ?? [])) add('efeito', e.rotulo, { efeito: e, quem: 'proprio' }, 'fa-wand-sparkles')
    if (a.efeito_grupo) add('efeito', `${a.efeito_grupo.rotulo} (grupo)`, { efeito: a.efeito_grupo, quem: 'grupo' }, 'fa-users')
    if (a.tabela) {
      const n = a.tabela_qtd ?? 1
      add('tabela', `Rolar ${n > 1 ? n + '× ' : ''}${t(`tabela.${a.tabela}`)}`, { tabela: a.tabela, qtd: n }, 'fa-table-list')
    }
    if (a.pnj) add('tabela', 'Rolar PNJ aleatório', { tabela: 'pnj', qtd: 1 }, 'fa-user')
    if (a.coragem_temporaria) add('aplicar', `Ganhar ${a.coragem_temporaria} de Coragem temporária`, { tipo: 'coragem_temp', valor: a.coragem_temporaria, quem: 'proprio' }, 'fa-shield-heart')
    if (a.ganhar_pm) add('aplicar', `Ganhar ${a.ganhar_pm} Ponto de Missão`, { tipo: 'pm', valor: a.ganhar_pm, quem: 'proprio' }, 'fa-star')
    if (a.moedas) add('aplicar', `Ganhar uma bolsa de Moedas (${t(`moeda.${a.moedas}`)})`, { tipo: 'moedas', valor: a.moedas, quem: 'proprio' }, 'fa-coins')
    if (a.invocar) {
      const inv = a.invocar.fera ? comTracosDeFera(actor, a.invocar) : a.invocar
      add('invocar', `${inv.fera ? 'Criar ficha do' : 'Invocar'} ${inv.nome}`, { invocar: inv }, 'fa-person-circle-plus')
    }
    if (a.tracos_fera) add('tracosFera', `Escolher ${a.tracos_fera} Traços de Fera`, { n: a.tracos_fera, actor: actor?.uuid }, 'fa-paw')
    if (a.runas) add('runas', 'Rolar Palavras Rúnicas', { runas: a.runas }, 'fa-scroll')
    if (a.dado_2d6) add('rolar', 'Rolar 2d6', { formula: '2d6', tipo: 'generico' })
    if (a.transferir_coragem) add('rolar', a.transferir_coragem === 'cura' ? 'Transferir Coragem' : 'Transferir Pavor', { formula: '1d6', tipo: a.transferir_coragem }, 'fa-right-left')
  }
  return out
}

/** "9 no d12, +1 de Intimidação": como o total saiu. */
function contaDoTeste({ roll, linhas, mod, modo }) {
  const dados = roll.dice[0]?.results.map((r) => r.result) ?? []
  const soma = linhas.reduce((n, l) => n + l.valor, 0)
  const s = (v) => (v >= 0 ? `+${v}` : `–${Math.abs(v)}`)
  const tirou = dados.length > 1 ? `${dados.join(' e ')} nos d12 (${{ vantagem: 'Vantagem', desvantagem: 'Desvantagem', superior: 'Perícia Superior' }[modo]})` : `${dados[0]} no d12`
  return [tirou, ...linhas.map((l) => `${s(l.valor)} de ${l.rotulo}`)].join(', ') + (soma !== mod ? `. O bônus para em ${s(mod)}` : '')
}

async function postarCartao(item, a, teste, { gastouPM = false } = {}) {
  const actor = item.actor
  const resultados = a.resultados ?? a.resultados_d12
  let textoFaixa = null
  if (teste && resultados) {
    const ks = Object.keys(resultados).map(Number).sort((x, y) => y - x)
    const k = ks.find((k) => teste.total >= k)
    if (k !== undefined) textoFaixa = resultados[k]
  }
  const descricao = await TextEditor.enrichHTML(item.system.description ?? '', { relativeTo: item, rollData: actor?.getRollData?.() })
  const ctx = {
    item, actor, gastouPM, descricaoHTML: descricao, volta: VOLTA[escopo(a.uso)],
    sub: [actor?.name, a.uso ? ROTULO_USO[a.uso] : null, a.instantanea ? 'Ação Instantânea' : null].filter(Boolean).join(', '),
    restantes: usosRestantes(item), limite: LIMITE[a.uso],
    teste: teste ? {
      ...teste, rotuloFaixa: (a.ataque ? RESULTADO_ATAQUE : RESULTADO)[teste.faixa],
      conta: contaDoTeste(teste), regua: regua(teste.faixa, !!a.ataque),
      alvoMin: a.alvo_min, sucessoAlvo: a.alvo_min ? teste.total >= a.alvo_min : null,
    } : null,
    textoFaixa: textoFaixa ? await TextEditor.enrichHTML(textoFaixa) : null,
    botoes: botoes(item, a, teste),
  }
  const content = await renderTemplate(tpl('cartao-habilidade.hbs'), ctx)
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }), content,
    rolls: teste ? [teste.roll] : [],
    flags: { [ID]: { item: item.uuid, faixa: teste?.faixa ?? null, total: teste?.total ?? null } },
  })
}

// ------------------------------------------------------------------ botões do chat
function alvos(quem, msg) {
  if (quem === 'proprio') {
    const actor = fromUuidSync(lerFlag(msg, 'item') ?? '')?.actor ?? ChatMessage.getSpeakerActor(msg.speaker)
    return actor ? [actor] : []
  }
  if (quem === 'grupo') {
    const toks = canvas.tokens?.placeables.filter((t) => t.document.disposition === CONST.TOKEN_DISPOSITIONS.FRIENDLY && t.actor) ?? []
    return toks.length ? toks.map((t) => t.actor) : game.actors.filter((x) => x.type === 'player' && x.hasPlayerOwner)
  }
  const tg = [...game.user.targets].map((t) => t.actor).filter(Boolean)
  if (tg.length) return tg
  const sel = canvas.tokens?.controlled.map((t) => t.actor).filter(Boolean) ?? []
  if (sel.length) return sel
  ui.notifications.warn('Mire (alvo) ou selecione um token primeiro.')
  return []
}

export async function aoClicarBotao(ev, msg) {
  const btn = ev.currentTarget
  const acao = btn.dataset.eemAcao
  const d = JSON.parse(btn.dataset.eemDados || '{}')
  switch (acao) {
    case 'rolar': {
      let formula = d.formula
      if (d.vantagem) formula = formula.replace(/^1d(\d+)/, '2d$1kh')
      const roll = await new Roll(formula).evaluate()
      const tipo = d.tipo ?? 'generico'
      const rot = { cura: 'Cura', cura_propria: 'Cura', cura_grupo: 'Cura (grupo)', pavor: 'Pavor', pavor_proprio: 'Pavor sofrido', bloqueio: 'Bloqueio', gasto_coragem: 'Coragem gasta', generico: 'Rolagem' }[tipo] ?? tipo
      const quem = { cura_propria: 'proprio', pavor_proprio: 'proprio', cura_grupo: 'grupo', bloqueio: 'proprio', gasto_coragem: 'proprio' }[tipo] ?? 'alvo'
      const aplicar = ['cura', 'cura_propria', 'cura_grupo', 'pavor', 'pavor_proprio'].includes(tipo)
      const tipoAplicar = tipo.startsWith('cura') ? 'cura' : 'pavor'
      const dados = roll.dice.flatMap((x) => x.results.map((r) => r.result))
      const sobre = { proprio: 'Vale para quem usou.', grupo: 'Vale para o grupo todo.', alvo: tipoAplicar === 'cura' ? 'Marque como alvo quem vai receber.' : 'Marque o alvo antes. O Bloqueio dele é descontado.' }[quem]
      const cura = tipo.startsWith('cura')
      const content = await renderTemplate(tpl('cartao-rolagem.hbs'), {
        rot, total: roll.total, formula: roll.formula, conta: dados.length > 1 || String(roll.total) !== String(dados[0]) ? dados.map((x) => `${x}`).join(' + ') + ' nos dados' : '',
        img: icone(cura ? 'mao_cura' : tipo.startsWith('pavor') ? 'medo' : 'dados'), cor: cura ? 'creature' : tipo.startsWith('pavor') ? 'brasa' : 'pergaminho',
        botao: aplicar ? { acao: 'aplicar', cor: cura ? 'v' : 'r', icone: cura ? 'fa-heart' : 'fa-skull', dica: sobre, rotulo: cura ? `Curar ${roll.total}` : `Causar ${roll.total} de Pavor`, dados: JSON.stringify({ tipo: tipoAplicar, valor: roll.total, quem }) } : null,
      })
      return ChatMessage.create({ speaker: msg.speaker, content, rolls: [roll], flags: { [ID]: { item: lerFlag(msg, 'item') } } })
    }
    case 'aplicar': {
      for (const actor of alvos(d.quem ?? 'alvo', msg)) await aplicarRecurso(actor, d.tipo, d.valor)
      return
    }
    case 'condicao':
      for (const actor of alvos(d.quem, msg)) await aplicarComoGM(actor, 'status', { status: d.status, ativo: true })
      return
    case 'curar':
      for (const actor of alvos('alvo', msg)) await aplicarComoGM(actor, 'status', { status: d.status, ativo: false })
      return
    case 'efeito':
      for (const actor of alvos(d.quem, msg)) await aplicarComoGM(actor, 'efeito', { efeito: d.efeito, origem: lerFlag(msg, 'item') })
      return
    case 'tabela':
      return rolarTabela(d.tabela, d.qtd ?? 1)
    case 'runas':
      return estado.api.rolarRunas(d.runas, msg)
    case 'pegarItem':
      return estado.api.pegarItemMagico(d.n)
    case 'invocar':
      return invocar(d.invocar, msg)
    case 'tracosFera':
      return escolherTracosDeFera(d)
  }
}

export async function aplicarRecurso(actor, tipo, valor) {
  const s = actor.system
  if (tipo === 'cura') {
    const novo = Math.min((s.courage?.value ?? 0) + Number(valor), s.courage?.max ?? 999)
    return aplicarComoGM(actor, 'update', { 'system.courage.value': novo })
  }
  if (tipo === 'pavor') {
    const bloq = parseInt(s.block) || 0
    const dano = Math.max(0, Number(valor) - bloq)
    const novo = Math.max(0, (s.courage?.value ?? 0) - dano)
    ui.notifications.info(`${actor.name}: ${dano} de Pavor${bloq ? ` (${bloq} bloqueado)` : ''}.`)
    return aplicarComoGM(actor, 'update', { 'system.courage.value': novo })
  }
  if (tipo === 'coragem_temp') return aplicarComoGM(actor, 'update', { 'system.courage.value': (s.courage?.value ?? 0) + Number(valor) })
  if (tipo === 'pm') return aplicarComoGM(actor, 'update', { 'system.qp.value': (s.qp?.value ?? 0) + Number(valor) })
  if (tipo === 'moedas') return aplicarComoGM(actor, 'update', { [`system.coins.${valor}`]: (s.coins?.[valor] ?? 0) + 1 })
}

export async function rolarTabela(chave, qtd = 1) {
  if (chave === 'pnj') {
    const partes = await tabelasPNJ()
    if (partes.length) {
      for (let i = 0; i < qtd; i++) await rolarPNJ(partes)
      return
    }
  }
  const tabela = await tabelaPorChave(chave)
  if (!tabela) return ui.notifications.warn(`Tabela não encontrada: ${t(`tabela.${chave}`)}.`)
  for (let i = 0; i < qtd; i++) await rolarNaTabela(chave, tabela)
}

const ICONE_TABELA = { bencaos: 'protecao', maldicoes: 'maldicao', mutacoes: 'metamorfose', feiticos: 'varinha', alquimia: 'pocao', mundano: 'mochila', 'itens-magicos': 'gema', intruso: 'pegadas' }
async function rolarNaTabela(chave, tabela) {
  const { roll, results } = await tabela.draw({ displayChat: false })
  if (chave === 'itens-magicos') {
    const n = results.length ? roll?.total : null
    const item = n && (await dadosItensMagicos()).porN.get(n)
    if (item) return itemMagicoNoChat(item)
  }
  const textos = await Promise.all(results.map(async (r) => {
    if (r.documentUuid) return TextEditor.enrichHTML(`<p>@UUID[${r.documentUuid}]{${r.name}}</p>`)
    return TextEditor.enrichHTML(r.description || `<p>${foundry.utils.escapeHTML(r.name ?? '')}</p>`)
  }))
  const dados = {
    content: cartaoChat({
      img: icone(ICONE_TABELA[chave] ?? 'dados'), titulo: tabela.name, sub: `Tabela, ${roll?.formula ?? tabela.formula}`, cor: 'pedra',
      corpo: `<div class="eem-resultado"><b>${roll?.total ?? ''}</b><div>${textos.join('')}</div></div>`,
    }),
    rolls: roll ? [roll] : [],
  }
  return ChatMessage.create(comModoDoChat(dados))
}

/** Soma ao Amigo Fera do Forasteiro os Traços de Fera que estão na ficha. */
function comTracosDeFera(actor, inv) {
  const out = { ...inv, nome: `${inv.nome} de ${actor.name}`, tracos: [] }
  for (const i of actor.items) {
    const f = autoDe(i)?.fera
    if (!f) continue
    for (const k of ['coragem', 'ataque', 'defesa', 'bloqueio']) out[k] += f[k] ?? 0
    out.tracos.push(f.nota ? `${i.name} (${f.nota})` : i.name)
  }
  return out
}

/** Amigo Fera para Sempre: mais Traços de Fera, com repetição. */
async function escolherTracosDeFera({ n, actor: uuid }) {
  const actor = await fromUuid(uuid)
  if (!actor?.isOwner) return ui.notifications.warn('Só quem controla o personagem escolhe os Traços de Fera.')
  const tracos = estado.api.dados.classes.find((c) => c.id === 'outlander').beneficios.find((g) => g.escolha === 3).itens
  const ops = tracos.map((x) => `<option value="${x.uuid}">${x.nome}: ${x.texto}</option>`).join('')
  const escolha = await DialogV2.prompt({
    classes: ['eem-livro'], position: { width: 480 },
    window: { title: 'Traços de Fera', icon: 'fas fa-paw' },
    content: `<p>Os Traços podem se repetir.</p>${Array.from({ length: n }, (_, i) => `<div class="form-group"><label>Traço ${i + 1}</label><select name="t${i}">${ops}</select></div>`).join('')}`,
    ok: { label: 'Guardar na ficha', callback: (_e, b) => Array.from({ length: n }, (_, i) => b.form.elements[`t${i}`].value) },
    rejectClose: false,
  })
  if (!escolha) return
  const docs = []
  for (const u of escolha) {
    const d = await dadosItem(u)
    delete d._id
    d._stats = { ...(d._stats ?? {}), compendiumSource: u }
    docs.push(d)
  }
  await actor.createEmbeddedDocuments('Item', docs)
  ui.notifications.info(`${actor.name}: ${docs.map((d) => d.name).join(', ')}.`)
}

async function invocar(inv, msg) {
  if (!game.user.isGM) return ui.notifications.info('Peça ao Mestre para colocar o aliado na cena.')
  const actor = await Actor.create({
    name: inv.nome, type: 'adversary', img: `systems/land-of-eem-rpg/assets/tokens/ally.webp`,
    system: { attack: Math.max(0, inv.ataque ?? 0), defense: inv.defesa ?? 0, block: inv.bloqueio ?? 0, description: inv.tracos?.length ? `<p><strong>Traços de Fera:</strong> ${inv.tracos.join(', ')}.</p>` : '', courage: { max: inv.coragem, value: inv.coragem }, dreadDie: inv.pavor ?? 'd6', dread: `1${inv.pavor ?? 'd6'}`, type: inv.fera ? 'critter' : 'hero', actions: 1 },
    prototypeToken: { disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY, actorLink: true },
  })
  ui.notifications.info(`${actor.name} criado na aba de Atores. Arraste para a cena.`)
}

/**
 * PNJ Aleatório: o sistema (2.2.6+) divide a tabela em partes ("PNJs Aleatórios - Primeiro Nome", "- Sobrenome",
 * "- Povo", "- Profissão", "- Motivação", "- Detalhe do Personagem"; em inglês "Random NPC - ..."). Rola todas e junta num cartão.
 */
const ORDEM_PNJ = ['primeiro nome', 'first name', 'sobrenome', 'last name', 'povo', 'folk', 'profissão', 'profession', 'motivação', 'motivation', 'detalhe', 'detail']
async function tabelasPNJ() {
  const pack = game.packs.get('land-of-eem-rpg.tables')
  if (!pack) return []
  const idx = await pack.getIndex()
  const ehPNJ = (n) => /^(PNJs? Aleat[óo]rios?|Random NPCs?)\s*[-–:]/i.test(n)
  const parte = (n) => n.replace(/^[^-–:]+[-–:]\s*/, '')
  const pos = (n) => { const p = parte(n).toLowerCase(); const i = ORDEM_PNJ.findIndex((k) => p.startsWith(k)); return i < 0 ? 99 : i }
  const entradas = idx.filter((e) => ehPNJ(e.name)).sort((a, b) => pos(a.name) - pos(b.name))
  return Promise.all(entradas.map(async (e) => ({ rotulo: parte(e.name), tabela: await pack.getDocument(e._id) })))
}
async function rolarPNJ(partes) {
  const linhas = []
  for (const { rotulo, tabela } of partes) {
    if (!tabela) continue
    const { results } = await tabela.draw({ displayChat: false })
    const txt = results.map((r) => r.name || r.description || r.text).filter(Boolean).join(', ')
    linhas.push(`<li><strong>${rotulo}:</strong> ${txt}</li>`)
  }
  return ChatMessage.create({ content: cartaoChat({ img: icone('mascara'), titulo: 'PNJ Aleatório', sub: 'Tabela', cor: 'pedra', corpo: `<ul>${linhas.join('')}</ul>` }) })
}
