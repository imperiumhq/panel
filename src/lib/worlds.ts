export type World = { name: string; folders: string[]; active: boolean; made: boolean }

const dims = ['_nether', '_the_end']

export function worldsFrom(paths: string[], active: string): World[] {
  const homes = [
    ...new Set(
      paths
        .map((p) => p.split('/').filter(Boolean))
        .filter((p) => p.at(-1) === 'level.dat' && p.length >= 2 && p.length <= 3)
        .map((p) => p.slice(0, -1).join('/')),
    ),
  ]
  const isDim = (h: string) => dims.some((d) => h.endsWith(d) && homes.includes(h.slice(0, -d.length)))
  const out: World[] = homes
    .filter((h) => !isDim(h))
    .map((h) => ({ name: h, folders: [h, ...dims.map((d) => `${h}${d}`).filter((d) => homes.includes(d))], active: h === active, made: true }))
  if (active && !out.some((w) => w.active)) out.push({ name: active, folders: [], active: true, made: false })
  return out.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, undefined, { numeric: true }))
}

export function resourcesFrom(paths: string[]) {
  const files = ['fxmanifest.lua', '__resource.lua']
  const seen = new Map<string, string>()
  for (const p of paths) {
    const parts = p.split('/').filter(Boolean)
    if (!files.includes(parts.at(-1) ?? '') || parts[0] !== 'resources' || parts.length < 3) continue
    const home = parts.slice(0, -1)
    const name = home.at(-1)!
    const inside = home.slice(1, -1)
    if (inside.some((x) => !/^\[.*\]$/.test(x)) || seen.has(name)) continue
    seen.set(name, home.join('/'))
  }
  return [...seen].map(([name, path]) => ({ name, path, group: path.split('/').slice(1, -1).join('/') })).sort((a, b) => a.name.localeCompare(b.name))
}

const line = (name: string) => new RegExp(`^[ \\t]*(#[ \\t]*)?(ensure|start)[ \\t]+("?)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\3[ \\t]*(#.*)?$`, 'm')

export function startsWith(cfg: string, name: string, group = '') {
  const own = cfg.match(new RegExp(line(name).source, 'gm')) ?? []
  if (own.some((l) => !/^[ \t]*#/.test(l))) return true
  return group
    .split('/')
    .filter(Boolean)
    .some((g) => (cfg.match(new RegExp(line(g).source, 'gm')) ?? []).some((l) => !/^[ \t]*#/.test(l)))
}

export function setStart(cfg: string, name: string, on: boolean) {
  const eol = cfg.includes('\r\n') ? '\r\n' : '\n'
  const rows = cfg.split(/\r?\n/)
  const re = line(name)
  if (!on) return rows.map((r) => (re.test(r) && !/^[ \t]*#/.test(r) ? `# ${r.trimStart()}` : r)).join(eol)
  const off = rows.findIndex((r) => re.test(r))
  if (off >= 0) {
    rows[off] = rows[off]!.replace(/^[ \t]*#[ \t]*/, '')
    return rows.join(eol)
  }
  let last = -1
  rows.forEach((r, i) => /^[ \t]*(ensure|start)[ \t]+/.test(r) && (last = i))
  if (last < 0) return `${cfg.replace(/(\r?\n)*$/, '')}${cfg.trim() ? eol : ''}ensure ${name}${eol}`
  rows.splice(last + 1, 0, `ensure ${name}`)
  return rows.join(eol)
}
