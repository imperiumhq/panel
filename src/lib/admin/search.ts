import { shallowRef, watch } from 'vue'
import { canAdmin } from '../api/admin'
import { readPeople } from '../api/admin-people'
import { palette as open, paletteText } from '../app/ui'
import { go, root } from '../app/route'
import { palette, settings, type PaletteItem } from '../plugins/registry'
import { nodes, servers, templates } from './data'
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
  ...(canAdmin('admin.servers.create') ? [{ id: 'an-server', group: 'Actions', label: 'Create a server', icon: 'plus' as const, run: () => go('admin/servers/new') }] : []),
  ...(canAdmin('admin.nodes.edit') ? [{ id: 'an-node', group: 'Actions', label: 'Add a node', icon: 'server' as const, run: () => go('admin/nodes/new') }] : []),
  { id: 'an-home', group: 'Actions', label: 'Back to my servers', icon: 'home' as const, run: () => go('home') },
])

add('settings', () => (canAdmin('admin.settings.read') ? settings.list((e) => e.area === 'admin').map((e) => ({ id: `as-${e.id}`, group: 'Settings', label: e.title, hint: e.hint, icon: e.icon, run: () => go(e.id === 'general' ? 'admin/settings' : `admin/settings/${e.id}`) })) : []), true)

add('servers', () => servers.map((s) => ({ id: `av-${s.id}`, group: 'Servers', label: s.name, hint: [s.ownerName, serverText[s.status]].filter(Boolean).join(' · '), words: `${s.id} ${s.uuid} ${s.address ?? ''} ${s.nodeName ?? ''}`, game: s.game, loader: s.software, dot: serverDot[s.status], plain: true, run: () => go(`admin/servers/${s.id}`) })), true)
const people = shallowRef<Awaited<ReturnType<typeof readPeople>>['items']>([])
let timer: ReturnType<typeof setTimeout> | undefined
let turn = 0
watch([open, paletteText], ([on, text]) => {
  clearTimeout(timer)
  const mine = ++turn
  const q = text.trim()
  if (!on || !q) return void (people.value = [])
  if (root.value !== 'admin' || q.length < 2 || !canAdmin('admin.users.read')) return
  timer = setTimeout(() => {
    readPeople({ q, limit: 20 })
      .then((r) => mine === turn && (people.value = r.items))
      .catch(() => {})
  }, 180)
})
add('users', () => people.value.map((u) => ({ id: `au-${u.id}`, group: 'People', label: u.name, hint: u.email, words: `${u.display} ${u.externalId ?? ''}`, icon: 'users' as const, run: () => go(`admin/users/${u.id}`) })), true)
add('nodes', () => nodes.map((n) => ({ id: `ao-${n.id}`, group: 'Nodes', label: n.name, hint: n.fqdn, words: n.ip, icon: 'server' as const, run: () => go(`admin/nodes/${n.id}`) })), true)
add('templates', () => templates.map((t) => ({ id: `at-${t.id}`, group: 'Templates', label: t.name, hint: t.game, words: t.software, icon: 'tools' as const, run: () => go(`admin/templates/${t.id}`) })), true)
