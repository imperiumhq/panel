import { reactive } from 'vue'
import { nodes } from '../app/games'
import { policy } from '../app/policy'
import type { NewServer } from '../app/newserver'
import { api, ApiError } from './client'
import type { LocationChoice, Server, ServerCard } from './contract'
import { serverApi } from './server'

type Variable = { env: string; name: string; defaultValue: string; userEditable: boolean }
export type Template = { id: string; game: string; software: string; name: string; images: { image: string; label: string }[]; variables: Variable[] }
type AdminNode = { id: string; name: string; location: { id: string; short: string; name: string } | null; public: boolean; maintenance: boolean; online: boolean; memoryMiB: number; memoryOver: number; diskMiB: number; diskOver: number; cpuThreads: number | null; used: { memoryMiB: number; diskMiB: number }; allocations: { total: number; used: number } }

export const catalog = reactive({ ready: false, error: '', templates: [] as Template[] })

const PLACE = 'location:'
const gib = (mib: number) => Math.round(mib / 1024)

export async function loadCatalog() {
  catalog.error = ''
  if (!policy.admin) return loadPublicCatalog()
  const [templates, list] = await Promise.all([api.get<Template[]>('/admin/templates'), api.get<AdminNode[]>('/admin/nodes')])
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
  const [templates, list] = await Promise.all([api.get<Template[]>('/templates'), api.get<LocationChoice[]>('/locations')])
  catalog.templates = templates
  const usable = list.filter((l) => l.freePorts > 0)
  nodes.splice(0, nodes.length, ...usable.map((l) => ({ id: `${PLACE}${l.id}`, name: l.name, where: l.country, memory: room(l.freeMemoryMiB), memUsed: 0, cpu: 16, cpuUsed: 0, disk: room(l.freeDiskMiB), diskUsed: 0, ports: [] as number[] })))
  if (!usable.length) catalog.error = 'There is no room for new servers right now. Ask an admin to add some.'
  catalog.ready = true
}

export function templateFor(game: string, software: string) {
  const forGame = catalog.templates.filter((t) => t.game === game)
  return forGame.find((t) => t.software === software) ?? forGame[0]
}

export const hasTemplate = (game: string) => catalog.templates.some((t) => t.game === game)

export async function createServer(d: NewServer) {
  const t = templateFor(d.game, d.software)
  if (!t) throw new ApiError(0, 'no_template', 'There is no template for this game on the panel yet.')
  const variables: Record<string, string> = {}
  const version = t.variables.find((v) => /(^|_)VERSION$/.test(v.env) && !/BUILD/.test(v.env))
  if (version && /^[\d.]+$/.test(d.version)) variables[version.env] = d.version
  return api.post<ServerCard>('/servers', {
    name: d.name.trim(),
    description: d.desc.trim(),
    template: t.id,
    ...(d.node.startsWith(PLACE) ? { location: d.node.slice(PLACE.length) } : { node: d.node }),
    memory: Math.round(d.memory * 1024),
    disk: Math.round(d.disk * 1024),
    cpu: Math.round(d.cpu * 100),
    variables,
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
