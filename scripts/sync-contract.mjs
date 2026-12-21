import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const from = resolve(process.env.IMPERIUM_API ?? join(here, '../../imperium-api'), 'contract')
const to = join(here, '../src/lib/api/contract.ts')

const permissions = readFileSync(join(from, 'permissions.ts'), 'utf8').trim()
const types = readFileSync(join(from, 'types.ts'), 'utf8')
  .replace(/^import type .*$\n?/gm, '')
  .trim()

const more = ['platform', 'webhooks'].map((f) => readFileSync(join(from, `${f}.ts`), 'utf8').trim())

writeFileSync(to, `${[permissions, types, ...more].join('\n\n')}\n`)
console.log(`wrote ${to}`)
