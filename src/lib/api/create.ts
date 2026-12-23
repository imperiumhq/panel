import { reactive } from 'vue'
import { checkValue, isVersion } from '../admin/template-rules'
import { loadGames, nodes } from '../app/games'
import { policy } from '../app/policy'
import type { NewServer } from '../app/newserver'
import { api, ApiError } from './client'
import type { LocationChoice, Server, ServerCard, TemplateChoice } from './contract'
import { demo } from './demo'
import { serverApi } from './server'
import { backupsHere } from './limits'

type AdminNode = { id: string; name: string; location: { id: string; short: string; name: string } | null; public: boolean; maintenance: boolean; online: boolean; memoryMiB: number; memoryOver: number; diskMiB: number; diskOver: number; cpuThreads: number | null; used: { memoryMiB: number; diskMiB: number }; allocations: { total: number; used: number } }

export const catalog = reactive({ ready: false, error: '', templates: [] as TemplateChoice[] })

const PLACE = 'location:'
const gib = (mib: number) => Math.round(mib / 1024)

export async function loadCatalog() {
  catalog.error = ''
  await loadGames()
  if (!policy.admin) return loadPublicCatalog()
  const [templates, list] = await Promise.all([api.get<TemplateChoice[]>('/templates'), api.get<AdminNode[]>('/admin/nodes')])
  catalog.templates = templates
  const usable = list.filter((n) => !n.maintenance && n.allocations.total > n.allocations.used)
  nodes.splice(
    0,
    nodes.length,
    ...usable.map((n) => ({
      id: n.id,
      name: n.name,
      where: n.location?.name ?? (n.online ? 'Online' : 'Offline'),
      memory: gib(n.memoryMiB * (n.memoryOver === -1 ? 10 : 1 + n.memoryOver / 100)),
      memUsed: gib(n.used.memoryMiB),
      cpu: n.cpuThreads ?? 16,
      cpuUsed: 0,
      disk: gib(n.diskMiB * (n.diskOver === -1 ? 10 : 1 + n.diskOver / 100)),
      diskUsed: gib(n.used.diskMiB),
      ports: [] as number[],
    })),
  )
  if (!usable.length) catalog.error = 'No node has a free port right now. Add a node or more ports in the admin area.'
  catalog.ready = true
}

const room = (mib: number | null) => (mib === null ? 1024 : Math.floor(mib / 1024))

async function loadPublicCatalog() {
  const [templates, list] = await Promise.all([api.get<TemplateChoice[]>('/templates'), api.get<LocationChoice[]>('/locations')])
  catalog.templates = templates
  const usable = list.filter((l) => l.freePorts > 0)
  nodes.splice(0, nodes.length, ...usable.map((l) => ({ id: `${PLACE}${l.id}`, name: l.name, where: l.country, memory: room(l.freeMemoryMiB), memUsed: 0, cpu: 16, cpuUsed: 0, disk: room(l.freeDiskMiB), diskUsed: 0, ports: [] as number[] })))
  if (!usable.length) catalog.error = 'There is no room for new servers right now. Ask an admin to add some.'
  catalog.ready = true
}

export const templatesFor = (game: string) => catalog.templates.filter((t) => t.game === game)
export const chosen = (d: NewServer) => catalog.templates.find((t) => t.id === d.template)

export const valueOf = (d: NewServer, v: TemplateChoice['variables'][number]) => d.values[v.env] ?? v.defaultValue
export const wrongValue = (d: NewServer, v: TemplateChoice['variables'][number]) => checkValue(v.rules, valueOf(d, v))

export function asks(t: TemplateChoice | undefined) {
  const open = (t?.variables ?? []).filter((v) => v.userEditable)
  const first = open.filter((v) => isVersion(v.env) || checkValue(v.rules, v.defaultValue) !== '')
  return { first, more: open.filter((v) => !first.includes(v)) }
}

export async function createServer(d: NewServer, eula: boolean) {
  const t = chosen(d)
  if (!t) throw new ApiError(0, 'no_template', 'There is no template for this game on the panel yet.')
  const variables = Object.fromEntries(t.variables.filter((v) => v.userEditable && d.values[v.env] !== undefined).map((v) => [v.env, d.values[v.env]!]))
  return api.post<ServerCard>('/servers', {
    name: d.name.trim(),
    description: d.desc.trim(),
    template: t.id,
    ...(d.node.startsWith(PLACE) ? { location: d.node.slice(PLACE.length) } : { node: d.node }),
    memory: Math.round(d.memory * 1024),
    disk: Math.round(d.disk * 1024),
    cpu: Math.round(d.cpu * 100),
    variables,
    ...(demo.on ? {} : { start: d.start, eula, ...(d.backup && backupsHere.value ? { backup: { cron: '0 4 * * *', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } } : {}) }),
  })
}

export async function waitInstalled(id: string, signal: { stop: boolean }) {
  const until = Date.now() + 15 * 60_000
  while (!signal.stop && Date.now() < until) {
    const s: Server = await serverApi.get(id, false)
    if (s.status === 'install_failed') throw new ApiError(0, 'install_failed', 'The install script failed. Open the console to see why.')
    if (s.status !== 'installing') return true
    await new Promise((r) => setTimeout(r, 2000))
  }
  return false
}
