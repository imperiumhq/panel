import type { AdminPermission } from '../api/contract'

export type ScopeChoice = { id: string; label: string; hint: string; perms: string[] }

const adminWords: Record<AdminPermission, [string, string]> = {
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

export function scopeWords(p: Groups, adminPermissions: readonly AdminPermission[]) {
  const all = Object.values(p).flat() as string[]

  const serverScopes: ScopeChoice[] = [
    { id: 'see', label: 'See servers', hint: 'Console, status, usage and activity', perms: ['console.read', 'console.prompts', ...p.usage, ...p.activity] },
    { id: 'power', label: 'Start and stop', hint: 'Power actions and console commands', perms: [...p.power, 'console.send'] },
    { id: 'files', label: 'Files', hint: 'Read, write and upload', perms: [...p.files] },
    { id: 'backups', label: 'Backups', hint: 'Make, download and restore', perms: [...p.backups] },
    { id: 'manage', label: 'Everything else on a server', hint: 'Settings, people, databases, ports, players and schedules', perms: all.filter((x) => !['console.', 'usage.', 'activity.', 'power.', 'files.', 'backups.'].some((s) => x.startsWith(s))) },
  ]

  const adminScopes: ScopeChoice[] = adminPermissions.map((x) => ({ id: x, label: adminWords[x][0], hint: adminWords[x][1], perms: [x] }))

  function permsOf(picked: Record<string, boolean>, full: boolean) {
    if (full) return ['*']
    return [...new Set([...serverScopes, ...adminScopes].filter((s) => picked[s.id]).flatMap((s) => s.perms))]
  }

  function scopeText(scopes: string[]) {
    if (scopes.includes('*')) return 'Everything'
    const names = serverScopes.filter((s) => s.perms.every((x) => scopes.includes(x))).map((s) => s.label)
    const admin = scopes.includes('admin') ? ['The whole admin area'] : adminScopes.filter((s) => scopes.includes(s.id)).map((s) => `Admin ${s.label.toLowerCase()}`)
    const known = new Set(serverScopes.filter((s) => names.includes(s.label)).flatMap((s) => s.perms))
    const more = scopes.filter((x) => x !== 'admin' && !x.startsWith('admin.') && !known.has(x)).length
    return [...names, ...admin, ...(more ? [`${more} more ${more === 1 ? 'permission' : 'permissions'}`] : [])].join(', ') || 'Nothing'
  }

  return { serverScopes, adminScopes, permsOf, scopeText }
}

export const addressLines = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))]
