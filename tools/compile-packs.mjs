// Compila packs/_source/<pack>/*.json em packs/<pack> (LevelDB).
import { compilePack } from '@foundryvtt/foundryvtt-cli'
import { rmSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
for (const name of readdirSync(path.join(root, 'packs/_source'))) {
  const src = path.join(root, 'packs/_source', name)
  const dst = path.join(root, 'packs', name)
  rmSync(dst, { recursive: true, force: true })
  await compilePack(src, dst, { log: false, recursive: false })
  console.log(`compilado: ${name}`)
}
