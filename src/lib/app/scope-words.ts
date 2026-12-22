import type { AdminArea } from '../api/contract'

export type ScopeChoice = { id: string; label: string; hint: string; perms: string[] }
export type AreaChoice = ScopeChoice & { parts: { id: string; label: string; hint: string }[] }
type Area = { area: string; perms: { id: string; label: string; hint: string }[] }

const adminWords: Record<AdminArea, [string, string]> = {
  'admin.overview': ['Overview', 'Counts and node health'],
  'admin.users': ['People', 'Make, edit and suspend accounts'],
  'admin.servers': ['Servers', 'Make, change, suspend and delete any server'],
  'admin.nodes': ['Nodes', 'Nodes, ports and locations'],
  'admin.templates': ['Templates', 'Edit and import templates'],
  'admin.resources': ['Shared resources', 'Database hosts, mounts and backup storage'],
  'admin.settings': ['Settings', 'Panel settings and domains'],
  'admin.audit': ['Audit log', 'Read the audit log and activity'],
}

type Groups = Record<'usage' | 'activity' | 'power' | 'files' | 'backups', readonly string[]>

export function scopeWords(p: Groups, areas: readonly Area[]) {
  const all = Object.values(p).flat() as string[]

  const serverScopes: ScopeChoice[] = [
    { id: 'see', label: 'See servers', hint: 'Console, status, usage and activity', perms: ['console.read', 'console.prompts', ...p.usage, ...p.activity] },
    { id: 'power', label: 'Start and stop', hint: 'Power actions and console commands', perms: [...p.power, 'console.send'] },
    { id: 'files', label: 'Files', hint: 'Read, write and upload', perms: [...p.files] },
    { id: 'backups', label: 'Backups', hint: 'Make, download and restore', perms: [...p.backups] },
    { id: 'manage', label: 'Everything else on a server', hint: 'Settings, people, databases, ports, players and schedules', perms: all.filter((x) => !['console.', 'usage.', 'activity.', 'power.', 'files.', 'backups.'].some((s) => x.startsWith(s)) && x !== 'settings.delete') },
    { id: 'delete', label: 'Delete the server', hint: 'With its files, databases and backups', perms: all.filter((x) => x === 'settings.delete') },
  ]

  const adminScopes: AreaChoice[] = (Object.entries(adminWords) as [AdminArea, [string, string]][]).map(([id, [label, hint]]) => ({ id, label, hint, perms: [id], parts: (areas.find((a) => a.area === id)?.perms ?? []).filter((x) => x.id !== id) }))

  function permsOf(picked: Record<string, boolean>, full: boolean) {
    if (full) return ['*']
    const admin = adminScopes.flatMap((s) => (picked[s.id] ? s.perms : s.parts.filter((x) => picked[x.id]).map((x) => x.id)))
    return [...new Set([...serverScopes.filter((s) => picked[s.id]).flatMap((s) => s.perms), ...admin])]
  }

  function scopeText(scopes: string[]) {
    if (scopes.includes('*')) return 'Everything'
    const names = serverScopes.filter((s) => s.perms.every((x) => scopes.includes(x))).map((s) => s.label)
    const admin = scopes.includes('admin') ? ['The whole admin area'] : adminScopes.flatMap((s) => (scopes.includes(s.id) ? [`Admin ${s.label.toLowerCase()}`] : s.parts.filter((x) => scopes.includes(x.id)).map((x) => `Admin: ${x.label.toLowerCase()}`)))
    const known = new Set(serverScopes.filter((s) => names.includes(s.label)).flatMap((s) => s.perms))
    const more = scopes.filter((x) => x !== 'admin' && !x.startsWith('admin.') && !known.has(x)).length
    return [...names, ...admin, ...(more ? [`${more} more ${more === 1 ? 'permission' : 'permissions'}`] : [])].join(', ') || 'Nothing'
  }

  return { serverScopes, adminScopes, permsOf, scopeText }
}

export const addressLines = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))]
