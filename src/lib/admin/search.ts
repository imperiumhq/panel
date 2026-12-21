import { canAdmin } from '../api/admin'
import { go } from '../app/route'
import { palette, settings, type PaletteItem } from '../plugins/registry'
import { nodeOf, nodes, servers, templates, userOf, users } from './data'
import { adminGroups } from './nav'
import './settings-sections'
import { serverDot, serverText } from './ui'

type Perm = Parameters<typeof canAdmin>[0]
const add = (id: string, items: () => PaletteItem[], typed = false) => palette.add({ id: `admin-${id}`, area: 'admin', typed, items })

add('pages', () =>
  adminGroups.value.flatMap((g) =>
    g.items
      .filter((i) => !i.perm || canAdmin(i.perm as Perm))
      .map((i) => ({ id: `ap-${i.id || 'overview'}`, group: 'Pages', label: i.n, hint: g.id === 'overview' ? undefined : g.name, icon: i.i, run: () => (i.run ? i.run() : go(i.to ?? (i.id ? `admin/${i.id}` : 'admin'))) })),
  ),
)

add('new', () => [
  ...(canAdmin('admin.servers') ? [{ id: 'an-server', group: 'Actions', label: 'Create a server', icon: 'plus' as const, run: () => go('admin/servers/new') }] : []),
  ...(canAdmin('admin.nodes') ? [{ id: 'an-node', group: 'Actions', label: 'Add a node', icon: 'server' as const, run: () => go('admin/nodes/new') }] : []),
  { id: 'an-home', group: 'Actions', label: 'Back to my servers', icon: 'home' as const, run: () => go('home') },
])

add('settings', () => (canAdmin('admin.settings') ? settings.list((e) => e.area === 'admin').map((e) => ({ id: `as-${e.id}`, group: 'Settings', label: e.title, hint: e.hint, icon: e.icon, run: () => go(e.id === 'general' ? 'admin/settings' : `admin/settings/${e.id}`) })) : []), true)

add('servers', () => servers.map((s) => ({ id: `av-${s.id}`, group: 'Servers', label: s.name, hint: [userOf(s.owner)?.name, serverText[s.status]].filter(Boolean).join(' · '), words: `${s.id} ${s.uuid} ${s.address ?? ''} ${nodeOf(s.node)?.name ?? ''}`, game: s.game, loader: s.software, dot: serverDot[s.status], plain: true, run: () => go(`admin/servers/${s.id}`) })), true)
add('users', () => users.map((u) => ({ id: `au-${u.id}`, group: 'People', label: u.name, hint: u.email, words: u.display, icon: 'users' as const, run: () => go(`admin/users/${u.id}`) })), true)
add('nodes', () => nodes.map((n) => ({ id: `ao-${n.id}`, group: 'Nodes', label: n.name, hint: n.fqdn, words: n.ip, icon: 'server' as const, run: () => go(`admin/nodes/${n.id}`) })), true)
add('templates', () => templates.map((t) => ({ id: `at-${t.id}`, group: 'Templates', label: t.name, hint: t.game, words: t.software, icon: 'tools' as const, run: () => go(`admin/templates/${t.id}`) })), true)
