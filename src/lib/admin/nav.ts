import { computed, reactive } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import { go, parts } from '../app/route'
import { nodes, servers, users } from './data'

export type NavItem = { id: string; n: string; i: IconRole; to?: string; count?: () => number | undefined; alert?: () => boolean; perm?: string }
export type NavGroup = { id: string; name: string; i: IconRole; items: NavItem[] }

export const adminGroups: NavGroup[] = [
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
      { id: 'updates', n: 'Updates', i: 'update', perm: 'admin' },
      { id: 'audit', n: 'Audit log', i: 'scroll', perm: 'admin.audit' },
      { id: 'license', n: 'License', i: 'tag', perm: 'admin' },
    ],
  },
]

export const adminItems = adminGroups.flatMap((g) => g.items)
export const section = computed(() => (parts.value[0] === 'admin' ? (parts.value[1] ?? '') : ''))
export const sub = computed(() => parts.value[2] ?? '')
export const tab = computed(() => parts.value[3] ?? '')
export const currentItem = computed(() => adminItems.find((i) => i.id === section.value) ?? adminItems[0])
export const currentGroup = computed(() => adminGroups.find((g) => g.items.some((i) => i.id === section.value)) ?? adminGroups[0])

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
