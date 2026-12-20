import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const from = resolve(process.env.IMPERIUM_PLUGINS ?? join(here, '../../imperium-plugins'), 'sdk/client')
const to = join(here, '../src/lib/plugins/sdk')
const sdk = resolve(from, '..')

mkdirSync(to, { recursive: true })
for (const f of ['protocol.ts', 'types.ts', 'api.ts']) {
  writeFileSync(join(to, f), readFileSync(join(from, f), 'utf8'))
  console.log(`wrote ${join(to, f)}`)
}
writeFileSync(join(to, '../manifest.ts'), readFileSync(join(sdk, 'manifest.ts'), 'utf8'))
console.log(`wrote ${join(to, '../manifest.ts')}`)
