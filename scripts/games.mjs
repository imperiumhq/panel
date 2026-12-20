import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const UA = 'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/130.0'
const steam = (app, hash) => `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${app}/${hash}.ico`

const games = [
  { id: 'minecraft', url: 'https://minecraft.wiki/w/Special:FilePath/Grass_Block_JE7_BE6.png' },
  { id: 'bedrock', url: 'https://minecraft.wiki/w/Special:FilePath/Bedrock_JE2_BE2.png' },
  { id: 'rust', url: steam(252490, 'acf87ad23570b3c81f8c9cfc19544a07edd8b632'), frame: 0 },
  { id: 'valheim', url: 'https://valheimgame.com/apple-touch-icon.png' },
  { id: 'terraria', url: steam(105600, 'a4ce7b163832f35ffcbf560ca40974bccd5d4cd5'), frame: 4 },
  { id: 'palworld', url: steam(1623730, '22a20bdaa6d782f60caa45eb7b02fc2411dcd988'), frame: 4 },
  { id: 'discord', url: 'https://cdn.simpleicons.org/discord', svg: true },
  { id: 'node', url: 'https://cdn.simpleicons.org/nodedotjs', svg: true },
  { id: 'python', url: 'https://cdn.simpleicons.org/python', svg: true },
  { id: 'go', url: 'https://cdn.simpleicons.org/go', svg: true },
]

const out = 'public/games'
const tmp = mkdtempSync(join(tmpdir(), 'games-'))
mkdirSync(out, { recursive: true })

for (const g of games) {
  const res = await fetch(g.url, { headers: { 'User-Agent': UA } })
  if (!res.ok) {
    console.log(g.id, res.status)
    continue
  }
  const buf = Buffer.from(await res.arrayBuffer())
  if (g.svg) {
    const svg = buf.toString('utf8')
    if (!svg.trim().startsWith('<svg') || /<script|\son\w+=/i.test(svg)) continue
    writeFileSync(join(out, `${g.id}.svg`), svg)
    continue
  }
  const src = join(tmp, g.id)
  writeFileSync(src, buf)
  const input = g.frame === undefined ? src : `ico:${src}[${g.frame}]`
  execFileSync('magick', [input, '-resize', '128x128', '-strip', join(out, `${g.id}.png`)])
}

console.log(games.map((g) => g.id))
