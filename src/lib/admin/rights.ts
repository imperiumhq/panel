export type Right = { id: string; label: string; hint: string }
export type PermGroup = { id: string; area: string; label: string; perms: Right[] }

const group = (id: string, label: string, perms: [string, string, string][]): PermGroup => ({ id, area: `admin.${id}`, label, perms: perms.map(([part, name, hint]) => ({ id: part ? `admin.${id}.${part}` : `admin.${id}`, label: name, hint })) })

export const adminPermGroups: PermGroup[] = [
  group('users', 'People', [
    ['read', 'See people', 'Accounts, sessions, keys and limits'],
    ['edit', 'Add and change people', 'Invites, names, notes, limits and suspending. Never admins or staff'],
    ['access', 'Help with signing in', 'Email address, reset links, two-factor, sessions, passkeys and keys'],
    ['delete', 'Delete people', 'Accounts that own servers also need every right on servers'],
  ]),
  group('servers', 'Servers', [
    ['read', 'See servers', 'Every server and backup. Secrets in the startup stay hidden'],
    ['power', 'Start and stop', 'Power actions on any server'],
    ['create', 'Create servers', 'For anyone, without the limits people have'],
    ['edit', 'Change servers', 'Limits, startup, ports, databases, mounts and moves'],
    ['suspend', 'Suspend servers', 'And lift it again'],
    ['delete', 'Delete and reinstall', 'Servers, their databases and backups'],
  ]),
  group('nodes', 'Nodes', [
    ['read', 'See nodes', 'Nodes, their log, ports and locations'],
    ['edit', 'Add and change nodes', 'Nodes, ports, maintenance and locations'],
    ['delete', 'Remove nodes', 'Nodes and locations'],
  ]),
  group('templates', 'Templates', [
    ['read', 'See templates', 'Templates and the store'],
    ['edit', 'Add and change templates', 'Editing, importing, updates and the store'],
    ['delete', 'Delete templates', 'Only ones no server uses'],
  ]),
  group('resources', 'Resources', [
    ['read', 'See shared resources', 'Database hosts, mounts and backup storage'],
    ['edit', 'Add and change them', 'Including their sign-in details'],
    ['delete', 'Remove them', 'Only ones nothing uses'],
  ]),
  group('settings', 'Settings', [
    ['read', 'See settings', 'Settings, domains, integrations and the mail log'],
    ['edit', 'Change settings', 'Name, branding, sign-in buttons and domains. Email and the address need an admin'],
  ]),
  group('overview', 'Overview', [['', 'See the overview', 'Counts, node health and recent changes']]),
  group('audit', 'Audit log', [['', 'Read the audit log and activity', 'What staff did, and everyone’s sign-ins and changes']]),
]

export const allAdminPerms = adminPermGroups.flatMap((g) => g.perms.map((p) => p.id))

const looks = (g: PermGroup) => g.perms.find((p) => p.id === `${g.area}.read`)?.id

export const spread = (perms: readonly string[]) => adminPermGroups.flatMap((g) => g.perms.filter((p) => perms.includes(g.area) || perms.includes(p.id) || (p.id === looks(g) && g.perms.some((x) => perms.includes(x.id)))).map((p) => p.id))

export const folded = (perms: readonly string[]) => adminPermGroups.flatMap((g) => (g.perms.every((p) => perms.includes(p.id)) ? [g.area] : g.perms.filter((p) => perms.includes(p.id)).map((p) => p.id)))

export function switched(perms: readonly string[], id: string, on: boolean) {
  const g = adminPermGroups.find((x) => x.perms.some((p) => p.id === id))
  const look = g && looks(g)
  if (on) return spread([...perms, id])
  const gone = id === look ? g!.perms.map((p) => p.id) : [id]
  return perms.filter((p) => !gone.includes(p))
}

export function onlyLooking(perms: readonly string[], g: PermGroup) {
  const look = looks(g)
  const rest = perms.filter((p) => !g.perms.some((x) => x.id === p))
  return look ? spread([...rest, look]) : spread([...rest, g.area])
}
