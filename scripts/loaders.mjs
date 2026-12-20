import { writeFileSync } from 'node:fs'

const want = ['paper', 'purpur', 'folia', 'fabric', 'neoforge', 'forge', 'velocity', 'quilt', 'spigot', 'bukkit', 'bungeecord', 'waterfall']
const res = await fetch('https://api.modrinth.com/v2/tag/loader', { headers: { 'User-Agent': 'panel-concept/0.1' } })
const tags = await res.json()
const out = {}
for (const t of tags) {
  if (!want.includes(t.name)) continue
  const svg = String(t.icon)
  if (!svg.trim().startsWith('<svg') || /<script|\son\w+=/i.test(svg)) continue
  out[t.name] = svg.replace(/\s+/g, ' ').trim()
}
writeFileSync('src/lib/loader-icons.ts', `export const loaderIcons: Record<string, string> = ${JSON.stringify(out, null, 2)}\n`)
console.log(Object.keys(out))
