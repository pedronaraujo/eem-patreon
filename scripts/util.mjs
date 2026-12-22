export const ID = 'eem-patreon'

/** Estado global: caminho base (muda no modo de teste) e a API pública. */
export const estado = { base: `modules/${'eem-patreon'}`, api: null, dev: false, devItens: null }
export const tpl = (nome) => `modules/eem-patreon/templates/${nome}`
export const TEMPLATES = ['dialogo-rolagem.hbs', 'cartao-habilidade.hbs', 'cartao-rolagem.hbs', 'dialogo-runas.hbs', 'painel-mestre.hbs', 'nivel.hbs', 'criacao/nav.hbs', 'criacao/corpo.hbs', 'criacao/rodape.hbs', 'criacao/numeros.hbs', 'itens-magicos.hbs']

/** Documento de item do compêndio (ou do pacote de teste, no modo de teste). */
export async function dadosItem(uuid) {
  // No modo de teste, os itens do commit testado valem mais que os do compêndio instalado (que pode estar desatualizado).
  if (estado.dev) {
    if (!estado.devItens) estado.devItens = await (await fetch(`${estado.base}/data/dev-itens.json`)).json()
    const d = estado.devItens[uuid]
    if (d) return foundry.utils.deepClone(d)
  }
  const doc = await fromUuid(uuid).catch(() => null)
  if (doc) return doc.toObject()
  if (!estado.devItens) estado.devItens = await (await fetch(`${estado.base}/data/dev-itens.json`)).json()
  const d = estado.devItens[uuid]
  return d ? foundry.utils.deepClone(d) : null
}

export const SKILLS = {
  charm: 'Charme', inspire: 'Inspirar', mettle: 'Brio', perception: 'Percepção',
  athletics: 'Atletismo', intimidate: 'Intimidação', might: 'Potência', vitality: 'Vitalidade',
  nimbleness: 'Agilidade', search: 'Busca', sneak: 'Furtividade', trickery: 'Trapaça',
  lore: 'Conhecimento', realms: 'Terras', tinker: 'Gambiarra', wilderness: 'Sobrevivência',
  treasurehunting: 'Caça ao Tesouro',
}
export const ATRIBUTOS = {
  vim: { nome: 'Tino', pericias: ['charm', 'inspire', 'mettle', 'perception'] },
  vigor: { nome: 'Vigor', pericias: ['athletics', 'intimidate', 'might', 'vitality'] },
  knack: { nome: 'Pujança', pericias: ['nimbleness', 'search', 'sneak', 'trickery'] },
  knowhow: { nome: 'Saber', pericias: ['lore', 'realms', 'tinker', 'wilderness'] },
}
export const CONDICOES = {
  frightened: 'Apavorado', stunned: 'Atordoado', tired: 'Cansado', blinded: 'Cego', ensorcelled: 'Enfeitiçado',
  weakened: 'Enfraquecido', engulfed: 'Engolfado', entangled: 'Enredado', poisoned: 'Envenenado', wounded: 'Ferido',
  unconscious: 'Inconsciente', slowed: 'Lento', paralyzed: 'Paralisado', prone: 'Prostrado', burning: 'Queimando',
  bleeding: 'Sangrando', deafened: 'Surdo', overburdened: 'Sobrecarregado', ongoingDread: 'Pavor Contínuo',
}
export const TAMANHOS = { tiny: 'Minúsculo', small: 'Pequeno', medium: 'Médio', big: 'Grande' }

const TEXTOS = {
  'tabela.mundano': 'Itens Mundanos', 'tabela.feiticos': 'Feitiços', 'tabela.maldicoes': 'Maldições',
  'tabela.mutacoes': 'Mutações', 'tabela.bencaos': 'Bênçãos', 'tabela.alquimia': 'Receitas Alquímicas',
  'tabela.intruso': 'Reações do Intruso Errante', 'tabela.itens-magicos': 'Itens Mágicos (1d400)', 'tabela.pnj': 'PNJ Aleatório',
  'moeda.copper': 'Cobre', 'moeda.silver': 'Prata', 'moeda.gold': 'Ouro', 'moeda.ancient': 'Antigas',
}
export const t = (k) => TEXTOS[k] ?? k

// Tabelas: do sistema, do Bestiário (pelo nome) e deste módulo.
const TABELAS_SISTEMA = {
  mundano: 'Compendium.land-of-eem-rpg.tables.RollTable.O2keMTCY0OoSvvOb',
  intruso: 'Compendium.land-of-eem-rpg.tables.RollTable.2ijEeryMsnyVqkkM',
  pnj: 'Compendium.land-of-eem-rpg.tables.RollTable.7syMFZw3DIPs3lAD',
}
const TABELAS_NOME = { feiticos: ['Feitiços', 'Spells'], maldicoes: ['Maldições', 'Curses'], mutacoes: ['Mutações', 'Mutations'] }

export async function tabelaPorChave(chave) {
  const dados = estado.api?.dados
  const u = TABELAS_SISTEMA[chave] ?? dados?.tabelas?.[chave]
  if (u) {
    const tb = await fromUuid(u).catch(() => null)
    if (tb) return tb
  }
  const nomes = TABELAS_NOME[chave] ?? [t(`tabela.${chave}`)]
  const mundo = game.tables.find((x) => nomes.includes(x.name))
  if (mundo) return mundo
  for (const pack of game.packs.filter((p) => p.documentName === 'RollTable')) {
    const idx = await pack.getIndex()
    const e = idx.find((x) => nomes.includes(x.name))
    if (e) return pack.getDocument(e._id)
  }
  return null
}

// ---------------------------------------------------------------- socket do GM
const SOCKET = `module.${ID}`
export function registrarSocket() {
  game.socket.on(SOCKET, async (msg) => {
    if (!game.user.isActiveGM) return
    const actor = await fromUuid(msg.actor)
    if (actor) await executar(actor, msg.op, msg.dados)
  })
}

export async function aplicarComoGM(actor, op, dados) {
  if (actor.isOwner) return executar(actor, op, dados)
  if (!game.users.activeGM) return ui.notifications.warn('Nenhum Mestre conectado para aplicar o efeito.')
  game.socket.emit(SOCKET, { actor: actor.uuid, op, dados })
}

async function executar(actor, op, dados) {
  if (op === 'update') return actor.update(dados)
  if (op === 'status') return actor.toggleStatusEffect(dados.status, { active: dados.ativo })
  if (op === 'efeito') {
    const e = dados.efeito
    const dur = e.duracao ?? {}
    const efeito = {
      name: e.rotulo, img: 'icons/svg/aura.svg', origin: dados.origem ?? null, transfer: false,
      system: { changes: (e.changes ?? []).map((c) => ({ key: c.key, type: c.type ?? 'add', value: String(c.value), phase: 'initial' })) },
      flags: { [ID]: { duracao: typeof dur === 'string' ? dur : null } },
    }
    if (dur.rounds && game.combat) efeito.duration = { rounds: dur.rounds, startRound: game.combat.round, startTurn: game.combat.turn, combat: game.combat.id }
    return actor.createEmbeddedDocuments('ActiveEffect', [efeito])
  }
}

/** Remove efeitos temporários deste módulo ao fim de combate/cena. */
export async function limparEfeitos(actors, duracao) {
  for (const actor of actors) {
    const ids = actor.effects.filter((e) => {
      const d = lerFlag(e, 'duracao')
      return duracao === 'combate' ? (d === 'combate' || e.duration?.rounds) : d === duracao
    }).map((e) => e.id)
    if (ids.length) await actor.deleteEmbeddedDocuments('ActiveEffect', ids)
  }
}

/** Flags deste módulo sem exigir que o módulo esteja ativo (modo de teste). */
export const lerFlag = (doc, k) => doc?.flags?.[ID]?.[k]
export const gravarFlag = (doc, k, v) => doc.update({ [`flags.${ID}.${k}`]: v })

// ---------------------------------------------------------------- aparência comum
export const icone = (nome) => `${estado.base}/assets/icones/${nome}.svg`
/** Imagem do item pelo índice do compêndio (já carregado quando a janela abre). */
export const imagemDe = (uuid) => {
  if (estado.dev) return estado.devItens?.[uuid]?.img ?? null
  try { return fromUuidSync(uuid)?.img ?? null } catch { return null }
}
export const carregarImagens = async () => {
  if (estado.dev) { estado.devItens ??= await (await fetch(`${estado.base}/data/dev-itens.json`)).json(); return }
  await Promise.all(['classes', 'povos', 'profissoes'].map((n) => game.packs.get(`${ID}.${n}`)?.getIndex()))
}

/** Cartão do chat: faixa de cor com medalhão, título e subtítulo, e o corpo na página. */
export const cartaoChat = ({ img, titulo, sub = '', cor = '', corpo = '' }) => `<div class="eem-pagina eem-cartao" ${cor ? `data-cor="${cor}"` : ''}><header>${img ? `<img src="${img}" alt="">` : ''}<div><h3>${titulo}</h3>${sub ? `<small>${sub}</small>` : ''}</div></header><div class="corpo">${corpo}</div></div>`

/** Aplica ao cartão a visibilidade escolhida no chat (público, só Mestre, cego...). */
export function comModoDoChat(dados) {
  for (const [k, f] of [['messageMode', 'applyMode'], ['rollMode', 'applyRollMode']]) {
    if (typeof ChatMessage[f] !== 'function') continue
    try { ChatMessage[f](dados, game.settings.get('core', k)); break } catch { /* outro nome nesta versão */ }
  }
  return dados
}
