// Compila packs/_source/<pack>/*.json em packs/<pack> (LevelDB).
import { compilePack } from '@foundryvtt/foundryvtt-cli'
import { ClassicLevel } from 'classic-level'
import { rmSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
for (const name of readdirSync(path.join(root, 'packs/_source'))) {
  const src = path.join(root, 'packs/_source', name)
  const dst = path.join(root, 'packs', name)
  rmSync(dst, { recursive: true, force: true })
  await compilePack(src, dst, { log: false, recursive: false })
  await niveisDasCenas(dst)
  console.log(`compilado: ${name}`)
}

// O foundryvtt-cli ainda não conhece os Níveis de cena do Foundry 14 (scene.levels): grava cada Nível
// como subdocumento, como o próprio Foundry faz, e deixa na cena só a lista de ids.
async function niveisDasCenas(dst) {
  const db = new ClassicLevel(dst, { valueEncoding: 'json' })
  const lote = db.batch()
  let n = 0
  for await (const [k, v] of db.iterator()) {
    if (!k.startsWith('!scenes!') || !Array.isArray(v.levels) || typeof v.levels[0] !== 'object') continue
    for (const nivel of v.levels) { lote.put(`!scenes.levels!${v._id}.${nivel._id}`, nivel); n++ }
    v.levels = v.levels.map((l) => l._id)
    lote.put(k, v)
  }
  await lote.write()
  await db.close()
  if (n) console.log(`  ${n} nível(is) de cena`)
}
