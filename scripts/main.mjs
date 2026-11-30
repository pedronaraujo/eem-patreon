// Land of Eem — Conteúdo do Patreon (PT-BR): ponto de entrada.
import { ID, registrarSocket, limparEfeitos, CONDICOES, estado, tpl, TEMPLATES, aplicarComoGM } from './util.mjs'
import { usarItem, aoClicarBotao, autoDe, usosRestantes, LIMITE, ROTULO_USO, zerarUsos, rolarTabela } from './automacao.mjs'
import { CriacaoPersonagem } from './criacao.mjs'
import { SubirNivel, classeDoAtor } from './nivel.mjs'
import { PainelMestre, novaSessao, rolarRunas } from './mestre.mjs'
import { registrarFicha, CLASSE_FICHA } from './ficha.mjs'
import { registrarFichaAdversario } from './ficha-adversario.mjs'
import { gerarCovil, pungeonSala, pungeonChave, registrarConfigGeradores } from './geradores.mjs'
import { abrirItensMagicos, sortearItemMagico, itemMagicoNoChat, darItemMagico } from './itens-magicos.mjs'

const hooks = []
const cfg = (k, def) => (game.settings.settings.has(`${ID}.${k}`) ? game.settings.get(ID, k) : def)
const on = (nome, fn) => hooks.push([nome, Hooks.on(nome, fn)])

const api = {
  dados: null,
  usarItem,
  rolarTabela,
  rolarRunas,
  novaSessao,
  zerarUsos,
  gerarCovil,
  pungeonSala,
  pungeonChave,
  abrirItensMagicos,
  sortearItemMagico,
  itemMagicoNoChat,
  darItemMagico,
  abrirCriacao: (actor) => new CriacaoPersonagem({ actor }).render(true),
  abrirSubirNivel: (actor) => new SubirNivel({ actor }).render(true),
  /** Personagem sem classe está no nível 0: subir de nível abre a criação; depois, o Subir de Nível normal. */
  subirNivel: (actor) => (classeDoAtor(actor) ? new SubirNivel({ actor }) : new CriacaoPersonagem({ actor })).render(true),
  abrirPainelMestre: () => new PainelMestre().render(true),
  registrarFicha,
  registrarFichaAdversario,
  _hooks: hooks,
}

async function carregarDados() {
  const r = await fetch(`${estado.base}/data/criacao.json`)
  let txt = await r.text()
  if (estado.dev) txt = txt.replaceAll(`modules/${ID}/assets`, `${estado.base}/assets`)
  api.dados = JSON.parse(txt)
  try { api.icones = await (await fetch(`${estado.base}/data/icones.json`)).json() } catch (err) { api.icones = {}; console.warn(ID, err) }
}

estado.api = api
globalThis.EemPatreon = api

Hooks.once('init', () => {
  game.modules.get(ID).api = api
  game.settings.register(ID, 'botoesFicha', {
    name: 'Botões na ficha', hint: 'Mostra os botões de Usar, Criação e Subir de Nível na ficha do personagem.',
    scope: 'client', config: true, type: Boolean, default: true,
  })
  game.settings.register(ID, 'limparEfeitosCombate', {
    name: 'Limpar efeitos ao fim do Combate', hint: 'Remove os efeitos temporários criados pelas habilidades quando o Combate termina.',
    scope: 'world', config: true, type: Boolean, default: true,
  })
  registrarConfigGeradores()
  patchAtor()
  registrarFicha()
  registrarFichaAdversario()
})

// A v14 só preenche CONFIG.Actor.sheetClasses depois do init: a ficha ilustrada é registrada quando a do sistema aparece.
function registrarFichas(ultimaTentativa = false) {
  const ok = [registrarFicha(), registrarFichaAdversario()]
  if (ultimaTentativa && ok.some((x) => !x)) console.warn(`${ID} | ficha do sistema não encontrada; ficha ilustrada não registrada.`)
}
Hooks.once('setup', () => registrarFichas())

Hooks.once('ready', async () => {
  registrarFichas(true)
  await carregarDados()
  registrarSocket()
  registrarHooks()
})

/** Ajustes derivados que um ActiveEffect não expressa (bônus por Nível, passo de dado de Pavor). */
function patchAtor() {
  const C = CONFIG.Actor.documentClass
  if (C.prototype._eemPatreon) return
  C.prototype._eemPatreon = true
  const orig = C.prototype.prepareDerivedData
  C.prototype.prepareDerivedData = function () {
    orig.call(this)
    if (this.type !== 'player') return
    try {
      for (const item of this.items) {
        const a = item.flags?.[ID]?.auto
        if (!a) continue
        for (const e of a.efeitos ?? []) {
          if (e.value === '@level' && e.key === 'system.courage.max') this.system.courage.max += this.system.level ?? 1
        }
        if (a.passo_pavor) {
          const dados = ['d4', 'd6', 'd8', 'd10', 'd12']
          const i = dados.indexOf(this.system.dreadDie)
          if (i === 4) this.system.dreadMod = (this.system.dreadMod ?? 0) + 2
          else if (i >= 0) this.system.dreadDie = dados[i + 1]
        }
      }
    } catch (err) { console.error(ID, err) }
  }
}

/** Condições em MAIÚSCULAS nos textos (fichas de adversário, diários, chat): clique aplica nos alvos, Shift+clique remove. */
function cliqueCondicao(ev) {
  const a = ev.target.closest?.('a.eem-cond[data-eem-condicao]')
  if (!a) return
  ev.preventDefault()
  ev.stopPropagation()
  const status = a.dataset.eemCondicao
  let atores = [...game.user.targets].map((t) => t.actor).filter(Boolean)
  if (!atores.length) atores = canvas.tokens?.controlled.map((t) => t.actor).filter(Boolean) ?? []
  if (!atores.length) return ui.notifications.warn('Marque um alvo (ou selecione um token) para aplicar a condição.')
  const ativo = !ev.shiftKey
  for (const actor of atores) aplicarComoGM(actor, 'status', { status, ativo })
  ui.notifications.info(`${CONDICOES[status] ?? status} ${ativo ? 'aplicado em' : 'removido de'} ${atores.map((x) => x.name).join(', ')}.`)
}

function registrarHooks() {
  if (globalThis._eemCondClick) document.removeEventListener('click', globalThis._eemCondClick, true)
  globalThis._eemCondClick = cliqueCondicao
  document.addEventListener('click', cliqueCondicao, true)
  // Botões na ficha do personagem
  on('renderLandOfEemPlayerSheetV2', (app, element) => decorarFicha(app, element))
  // Botões nos cartões de chat
  on('renderChatMessageHTML', (msg, html) => {
    html.querySelectorAll('[data-eem-acao]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.preventDefault()
      aoClicarBotao({ currentTarget: b, shiftKey: ev.shiftKey }, msg)
    }))
    html.querySelectorAll('[data-eem-usar]').forEach((b) => b.addEventListener('click', async (ev) => {
      ev.preventDefault()
      const item = await fromUuid(b.dataset.eemUsar)
      if (item) usarItem(item, { event: ev })
    }))
  })
  // Usos de Combate voltam ao começar e ao terminar um Combate
  const atoresDoCombate = (combat) => combat.combatants.map((c) => c.actor).filter((a) => a?.type === 'player')
  on('combatStart', (combat) => { if (game.user.isActiveGM) zerarUsos(atoresDoCombate(combat), { sessao: false, combate: true }) })
  on('deleteCombat', (combat) => {
    if (!game.user.isActiveGM) return
    const atores = combat.combatants.map((c) => c.actor).filter(Boolean)
    zerarUsos(atores.filter((a) => a.type === 'player'), { sessao: false, combate: true })
    if (cfg('limparEfeitosCombate', true)) limparEfeitos(atores, 'combate')
  })
  // Imunidades a Condições
  on('preCreateActiveEffect', (effect) => {
    const actor = effect.parent
    if (!(actor instanceof Actor)) return
    const imunes = new Set(actor.items.contents.flatMap((i) => autoDe(i)?.imune ?? []))
    const st = [...(effect.statuses ?? [])].find((s) => imunes.has(s))
    if (st) {
      ui.notifications.info(`${actor.name} é imune a ${CONDICOES[st] ?? st}.`)
      return false
    }
  })
  // Botão do Painel do Mestre na barra de cenas
  on('getSceneControlButtons', (controls) => {
    if (!game.user.isGM) return
    const tokens = controls.tokens ?? controls.find?.((c) => c.name === 'token')
    if (!tokens) return
    const tool = { name: 'eem-mestre', title: 'Ferramentas do Mestre (Eem)', icon: 'fas fa-hat-wizard', button: true, onChange: () => api.abrirPainelMestre(), onClick: () => api.abrirPainelMestre(), order: 99 }
    if (Array.isArray(tokens.tools)) tokens.tools.push(tool)
    else tokens.tools['eem-mestre'] = tool
  })
}

function decorarFicha(app, element) {
  if (!cfg('botoesFicha', true)) return
  const actor = app.document
  const root = element instanceof HTMLElement ? element : element[0]
  if (!root || !actor?.isOwner) return
  // Cabeçalho: Criação e Subir de Nível
  const ilustrada = root.classList.contains(CLASSE_FICHA)
  const header = root.querySelector('.window-header')
  if (header && !ilustrada && !header.querySelector('.eem-hdr')) {
    const mk = (icone, titulo, fn) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'header-control icon eem-hdr fa-solid ' + icone
      b.dataset.tooltip = titulo
      b.setAttribute('aria-label', titulo)
      b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); fn() })
      return b
    }
    const ref = header.querySelector('[data-action="close"]')
    header.insertBefore(mk('fa-arrow-up-right-dots', 'Subir de Nível', () => api.subirNivel(actor)), ref)
  }
  // Itens com automação: botão Usar + marcadores de uso
  root.querySelectorAll('.item[data-item-id]').forEach((el) => {
    const item = actor.items.get(el.dataset.itemId)
    const a = autoDe(item)
    if (!a || a.passivo) return
    const temAcao = a.uso || a.teste || a.ataque || a.rolar || a.tabela || a.condicao_alvo || a.efeito_proprio || a.efeitos_alvo || a.runas || a.cura_resultado || a.coragem_temporaria || a.condicao_propria_botao || a.invocar
    if (!temAcao) return
    const h4 = el.querySelector('h4')
    if (!h4 || h4.querySelector('.eem-usar')) return
    const box = document.createElement('span')
    box.className = 'eem-usar-box'
    const resta = usosRestantes(item)
    if (resta !== null) {
      const lim = LIMITE[a.uso]
      const pips = document.createElement('span')
      pips.className = 'eem-pips'
      pips.dataset.tooltip = `${ROTULO_USO[a.uso]}: ${resta}/${lim} restante(s)`
      pips.innerHTML = Array.from({ length: lim }, (_, i) => `<i class="${i < resta ? 'fas' : 'far'} fa-circle"></i>`).join('')
      box.append(pips)
    }
    const b = document.createElement('a')
    b.className = 'eem-usar' + (resta === 0 ? ' esgotado' : '')
    b.innerHTML = '<i class="fas fa-play"></i> Usar'
    b.dataset.tooltip = 'Usar (Shift: sem diálogo)'
    b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); usarItem(item, { event: ev }) })
    box.append(b)
    h4.append(box)
  })
}

/** Carrega o código de um commit sem reinstalar o módulo (teste ao vivo). */
export async function devBoot(base) {
  const atual = game.modules.get(ID)?.api ?? globalThis.EemPatreonAnterior
  for (const [nome, id] of atual?._hooks ?? []) Hooks.off(nome, id)
  globalThis.EemPatreonAnterior = api
  estado.base = base
  estado.dev = true
  if (game.modules.get(ID)) game.modules.get(ID).api = api
  try { registrarConfigGeradores() } catch (err) { console.warn(ID, err) }
  try { registrarFicha() } catch (err) { console.warn(ID, err) }
  try { registrarFichaAdversario() } catch (err) { console.warn(ID, err) }
  patchAtor()
  for (const n of TEMPLATES) {
    const txt = await (await fetch(`${base}/templates/${n}`)).text()
    Handlebars.registerPartial(tpl(n), Handlebars.compile(txt))
  }
  for (const css of ['eem-patreon', 'ficha']) {
    if (document.querySelector(`#eem-patreon-css-${css}`)) continue
    const l = document.createElement('link'); l.id = `eem-patreon-css-${css}`; l.rel = 'stylesheet'; l.href = `${base}/styles/${css}.css`
    document.head.append(l)
  }
  await carregarDados()
  registrarSocket()
  registrarHooks()
  ui.notifications.info(`${ID}: código carregado de ${base}`)
  return api
}
