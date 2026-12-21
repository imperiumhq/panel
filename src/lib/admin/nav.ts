import { computed, reactive } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import { go, parts } from '../app/route'
import { nodes, servers, users } from './data'
import { updates } from './updates'
import { CORE, pages, parseKey, sidebar, sidebarGroups } from '../plugins/registry'
import { openExternal } from '../plugins/links'

export type NavItem = { id: string; n: string; i: IconRole; to?: string; count?: () => number | undefined; alert?: () => boolean; visible?: () => boolean; perm?: string; run?: () => void }
export type NavGroup = { id: string; name: string; i: IconRole; items: NavItem[] }

const adminCore: NavGroup[] = [
  { id: 'overview', name: 'Overview', i: 'grid', items: [{ id: '', n: 'Overview', i: 'grid' }] },
  {
    id: 'infra',
    name: 'Infrastructure',
    i: 'server',
    items: [
      { id: 'nodes', n: 'Nodes', i: 'server', perm: 'admin.nodes', count: () => nodes.length, alert: () => nodes.some((x) => x.status === 'offline') },
      { id: 'locations', n: 'Locations', i: 'location', perm: 'admin.nodes' },
      { id: 'databases', n: 'Database hosts', i: 'databases', perm: 'admin.resources' },
      { id: 'mounts', n: 'Mounts', i: 'move', perm: 'admin.resources' },
      { id: 'storage', n: 'Backup storage', i: 'cloud', perm: 'admin.resources' },
    ],
  },
  {
    id: 'servers',
    name: 'Servers',
    i: 'gamepad',
    items: [
      { id: 'servers', n: 'Servers', i: 'gamepad', perm: 'admin.servers', count: () => servers.length },
      { id: 'templates', n: 'Templates', i: 'tools', perm: 'admin.templates' },
      { id: 'store', n: 'Template store', i: 'store', perm: 'admin.templates' },
      { id: 'import', n: 'Import from Pterodactyl', i: 'swap', to: 'import', perm: 'admin' },
    ],
  },
  {
    id: 'people',
    name: 'People',
    i: 'users',
    items: [
      { id: 'users', n: 'Users', i: 'users', perm: 'admin.users', count: () => users.length },
      { id: 'roles', n: 'Roles', i: 'shield', perm: 'admin' },
    ],
  },
  {
    id: 'platform',
    name: 'Platform',
    i: 'settings',
    items: [
      { id: 'settings', n: 'Settings', i: 'settings', perm: 'admin.settings' },
      { id: 'domains', n: 'Domains', i: 'network', perm: 'admin.settings' },
      { id: 'integrations', n: 'Integrations', i: 'plugins', perm: 'admin.settings' },
      { id: 'api', n: 'API keys', i: 'key', perm: 'admin' },
      { id: 'announcements', n: 'Announcements', i: 'megaphone', perm: 'admin' },
      { id: 'updates', n: 'Updates', i: 'update', perm: 'admin', visible: () => !updates.hidden },
      { id: 'plugins', n: 'Plugins', i: 'plugins', perm: 'admin' },
      { id: 'themes', n: 'Themes', i: 'palette', perm: 'admin' },
      { id: 'audit', n: 'Audit log', i: 'scroll', perm: 'admin.audit' },
      { id: 'license', n: 'License', i: 'tag', perm: 'admin' },
    ],
  },
]

for (const g of adminCore) for (const it of g.items) sidebar.add({ id: it.id, label: it.n, icon: it.i, area: 'admin', group: g.id, href: it.to, perm: it.perm, count: it.count, alert: it.alert, visible: it.visible })

export const adminGroups = computed<NavGroup[]>(() =>
  sidebarGroups(
    'admin',
    adminCore.map((g) => ({ id: g.id, name: g.name, icon: g.i })),
  ).map((g) => ({
    id: g.id,
    name: g.name,
    i: g.icon,
    items: g.items.map((e) =>
      e.owner === CORE
        ? { id: e.id, n: e.label, i: e.icon, to: e.href, perm: e.perm, count: e.count, alert: e.alert }
        : { id: e.page ?? e.id, n: e.label, i: e.icon, run: e.page ? undefined : () => e.href && openExternal(e.href) },
    ),
  })),
)
const adminItems = computed(() => adminGroups.value.flatMap((g) => g.items))
const pluginItem = (id: string): NavItem | undefined => {
  const k = parseKey(id)
  return k ? { id, n: pages.find(id)?.title ?? 'Plugin', i: pages.find(id)?.icon ?? 'plugins' } : undefined
}
export const section = computed(() => (parts.value[0] === 'admin' ? (parts.value[1] ?? '') : ''))
export const sub = computed(() => parts.value[2] ?? '')
export const tab = computed(() => parts.value[3] ?? '')
export const currentItem = computed<NavItem>(() => adminItems.value.find((i) => i.id === section.value) ?? pluginItem(section.value) ?? adminItems.value[0]!)
export const currentGroup = computed(() => adminGroups.value.find((g) => g.items.some((i) => i.id === section.value)) ?? adminGroups.value[0]!)

export const intent = reactive<{ status?: string; node?: string; owner?: string; invite?: boolean; add?: boolean }>({})

export function goWith(to: string, i: typeof intent) {
  Object.assign(intent, i)
  go(to)
}

export function take<K extends keyof typeof intent>(k: K) {
  const v = intent[k]
  delete intent[k]
  return v
}
