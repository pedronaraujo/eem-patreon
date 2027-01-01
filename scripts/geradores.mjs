// Geradores do Mestre: covil aleatório e a mecânica de Chaves de A Busca da Trocadilmorra (Pungeon Quest).
import { ID, estado, cartaoChat, icone } from './util.mjs'

const { DialogV2 } = foundry.applications.api
const { TextEditor } = foundry.applications.ux

const COVIL = 'gerador-de-covis/Covil: '
// chaves internas: não mudam com a tradução dos nomes
const PUNG = 'pungeon-quest/Pungeon: '

async function rolar(chave) {
  const u = estado.api.dados?.tabelas?.[chave]
  const tb = u ? await fromUuid(u).catch(() => null) : null
  if (!tb) throw new Error(`Tabela não encontrada: ${chave}`)
  const { roll, results } = await tb.roll()
  const r = results[0]
  return { total: roll.total, html: r?.description || r?.name || '', texto: (r?.description || r?.name || '').replace(/<[^>]+>/g, '').trim() }
}

const umaDe = (txt) => {
  const op = txt.split(/\s+\/\s+/)
  return op[Math.floor(Math.random() * op.length)]
}

/** "O Charco das Sombras", "As Ruínas Uivantes": lugar e qualidade, com o adjetivo no plural quando preciso. */
async function nomeDoCovil() {
  const lugar = umaDe((await rolar(COVIL + 'Sufixo do Nome')).texto)
  let q = umaDe((await rolar(COVIL + 'Prefixo do Nome')).texto)
  if (/^[AO]s /.test(lugar) && !/^(d[aeo]s?|em) /.test(q)) q = q.replace(/ível$/, 'íveis').replace(/al$/, 'ais').replace(/e$/, 'es')
  return `${lugar} ${q}`
}

async function cartao(titulo, img, corpo, sub = 'Só o Mestre vê') {
  const content = await TextEditor.implementation.enrichHTML(cartaoChat({ img: icone(img), titulo, sub, cor: 'pedra', corpo }))
  return ChatMessage.create({ content, whisper: ChatMessage.getWhisperRecipients('GM').map((u) => u.id), speaker: { alias: 'Mestre' } })
}

/** Gera um covil completo: nome, motivo, salas (1d6 cada), armadilhas e o Chefe na última sala. */
export async function gerarCovil({ salas } = {}) {
  if (!game.user.isGM) return ui.notifications.warn('Só o Mestre pode gerar covis.')
  if (!salas) {
    salas = await DialogV2.prompt({
      classes: ['eem-livro'],
      window: { title: 'Gerar Covil', icon: 'fas fa-dungeon' },
      position: { width: 420 },
      content: '<div class="form-group"><label>Quantas salas</label><input type="number" name="n" value="5" min="1" max="20"></div>',
      ok: { label: 'Gerar', callback: (_e, b) => Number(b.form.elements.n.value) || 5 },
      rejectClose: false,
    })
    if (!salas) return
  }
  try {
    const nome = await nomeDoCovil()
    const motivo = await rolar(COVIL + 'Motivo para Ir')
    const lista = []
    for (let i = 1; i <= salas; i++) {
      const c = await rolar(COVIL + 'Conteúdo da Sala')
      const partes = []
      if (c.total <= 5) partes.push((await rolar(COVIL + 'Descrição de Sala')).html)
      if (c.total >= 3 && c.total <= 4) partes.push('<strong>Adversário do Covil</strong> (escolha um adequado ao terreno).')
      if (c.total === 5) partes.push(`<strong>Armadilha:</strong> ${(await rolar(COVIL + 'Armadilha')).html}`)
      if (c.total === 6) partes.push('<strong>Perigo de Masmorra</strong> (role no Livro Básico).')
      if (i === salas) partes.push('<strong>Chefe do Covil</strong> e a pilha de tesouro.')
      lista.push(`<li><strong>Sala ${i}</strong> (${c.total}): ${partes.join(' ')}</li>`)
    }
    const b = []
    for (const k of ['Início do Nome', 'Fim do Nome', 'Início da Alcunha', 'Fim da Alcunha', 'Criatura']) b.push(await rolar(`${COVIL}Chefe, ${k}`))
    const chefe = `${b[0].texto}${b[1].texto} ${b[3].texto} ${b[2].texto}`
    await cartao(nome, 'porta_masmorra', `<p><strong>Motivo:</strong> ${motivo.html}</p>`
      + '<p><strong>Aspectos do Local:</strong> role 4 conforme o terreno (Livro Básico).</p>'
      + `<ol>${lista.join('')}</ol>`
      + `<p><strong>Chefe:</strong> ${chefe}, ${b[4].html}</p>`
      + '<p class="eem-sub">Amarre tudo numa pequena história. As tabelas estão no diário Gerador de Covis.</p>')
  } catch (err) {
    ui.notifications.error(err.message)
  }
}

// -------------------------------------------------------------- Trocadilmorra
const chaves = () => game.settings.get(ID, 'pungeonChaves')
const meta = () => game.settings.get(ID, 'pungeonMeta')
const usados = () => game.settings.get(ID, 'pungeonUsados') ?? []

async function mudarChaves(delta) {
  const n = Math.max(0, chaves() + delta)
  await game.settings.set(ID, 'pungeonChaves', n)
  return n
}

function estadoChaves(n = chaves()) {
  const m = meta()
  return `<p><i class="fas fa-key"></i> <strong>Chaves: ${n}</strong> (o Lorde Trocadilho custa ${m}).${n >= m ? ' O grupo já pode enfrentar o Lorde Trocadilho!' : ''}</p>`
}

/** Nova sala da Trocadilmorra: rola o d12, ajusta as Chaves e, se houver Encontro, sorteia Criatura ou Enigma sem repetir. */
export async function pungeonSala() {
  if (!game.user.isGM) return ui.notifications.warn('Só o Mestre rola as salas da Trocadilmorra.')
  try {
    const sala = await rolar(PUNG + 'Nova Sala')
    const t = sala.total
    const delta = t <= 2 ? -1 : t <= 5 ? 0 : t <= 11 ? 1 : 2
    const n = await mudarChaves(delta)
    let corpo = `<p><strong>Sala (${t}):</strong> ${sala.html}</p>`
    if (t <= 8) {
      const tipo = await rolar(PUNG + 'Tipo de Encontro')
      const tabela = tipo.total <= 4 ? 'Criaturas' : 'Enigmas'
      const vistos = usados()
      let enc
      for (let i = 0; i < 30; i++) {
        enc = await rolar(PUNG + tabela)
        if (!vistos.includes(`${tabela}:${enc.total}`)) break
      }
      await game.settings.set(ID, 'pungeonUsados', [...vistos, `${tabela}:${enc.total}`])
      corpo += `<p><strong>${tabela === 'Criaturas' ? 'Criatura' : 'Enigma'} ${enc.total}:</strong> ${enc.html}</p><p class="eem-sub">Detalhes na página ${tabela} do diário A Busca da Trocadilmorra.</p>`
    }
    await cartao('Trocadilmorra: Nova Sala', 'portal', corpo + estadoChaves(n))
  } catch (err) {
    ui.notifications.error(err.message)
  }
}

/** Gastar Chaves: PNJ prisioneiro, item mágico, avançar quando o jogo trava ou abrir o santuário do Lorde Trocadilho. */
export async function pungeonChave() {
  if (!game.user.isGM) return ui.notifications.warn('Só o Mestre controla as Chaves da Trocadilmorra.')
  const n = chaves()
  const escolha = await DialogV2.wait({
    classes: ['eem-livro'],
    window: { title: `Chaves da Trocadilmorra: ${n}`, icon: 'fas fa-key' },
    position: { width: 560 },
    content: `<p>O grupo tem <strong>${n}</strong> Chaves. O que elas abrem?</p>`,
    buttons: [
      { action: 'pnj', label: 'PNJ (1)', icon: 'fas fa-user' },
      { action: 'item', label: 'Item Mágico (1)', icon: 'fas fa-gem' },
      { action: 'avancar', label: 'Avançar (1)', icon: 'fas fa-forward' },
      { action: 'punderlord', label: `Lorde Trocadilho (${meta()})`, icon: 'fas fa-crown' },
      { action: 'mais', label: '+1', icon: 'fas fa-plus' },
      { action: 'zerar', label: 'Recomeçar', icon: 'fas fa-rotate' },
    ],
    rejectClose: false,
  })
  if (!escolha) return
  if (escolha === 'mais') return cartao('Trocadilmorra', 'chave', '<p>+1 Chave.</p>' + estadoChaves(await mudarChaves(1)))
  if (escolha === 'zerar') {
    await game.settings.set(ID, 'pungeonChaves', 0)
    await game.settings.set(ID, 'pungeonUsados', [])
    return cartao('Trocadilmorra', 'portal', '<p>Chaves zeradas e encontros liberados para uma nova Trocadilmorra.</p>')
  }
  const custo = escolha === 'punderlord' ? meta() : 1
  if (n < custo) return ui.notifications.warn(`O grupo precisa de ${custo} Chave(s).`)
  const resto = await mudarChaves(-custo)
  try {
    if (escolha === 'pnj') {
      const r = await rolar(PUNG + 'PNJs Prisioneiros')
      return cartao('Trocadilmorra: PNJ libertado', 'mascara', `<p>${r.html}</p>` + estadoChaves(resto))
    }
    if (escolha === 'item') {
      const r = await rolar(PUNG + 'Itens Mágicos')
      return cartao('Trocadilmorra: Item Mágico', 'gema', `<p>${r.html}</p>` + estadoChaves(resto))
    }
    if (escolha === 'avancar') return cartao('Trocadilmorra', 'pegadas', '<p>O grupo gasta uma Chave e avança para a próxima sala.</p>' + estadoChaves(resto))
    return cartao('Trocadilmorra: o Lorde Trocadilho', 'coroa', '<p>As Chaves destrancam o santuário interno. Abra a página O Confronto Final do diário A Busca da Trocadilmorra.</p>' + estadoChaves(resto))
  } catch (err) {
    ui.notifications.error(err.message)
  }
}

export function registrarConfigGeradores() {
  if (game.settings.settings.has(`${ID}.pungeonChaves`)) return
  game.settings.register(ID, 'pungeonChaves', { scope: 'world', config: false, type: Number, default: 0 })
  game.settings.register(ID, 'pungeonUsados', { scope: 'world', config: false, type: Array, default: [] })
  game.settings.register(ID, 'pungeonMeta', {
    name: 'Trocadilmorra: Nível de Punição', hint: 'Quantas Chaves o grupo precisa gastar para enfrentar o Lorde Trocadilho.',
    scope: 'world', config: true, type: Number, default: 5,
    choices: { 5: 'Normal (5)', 7: 'Extremo (7)', 10: 'Cruel e Incomum (10)' },
  })
}
