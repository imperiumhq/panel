import { computed, reactive } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import { go, parts } from '../app/route'
import { adminPages } from './areas'
import { CORE, pages, parseKey, sidebar, sidebarGroups } from '../plugins/registry'
import { openExternal } from '../plugins/links'

export type NavItem = { id: string; n: string; i: IconRole; to?: string; count?: () => number | undefined; alert?: () => boolean; visible?: () => boolean; perm?: string; run?: () => void }
export type NavGroup = { id: string; name: string; i: IconRole; items: NavItem[] }

const groups: { id: string; name: string; icon: IconRole }[] = [
  { id: 'overview', name: 'Overview', icon: 'grid' },
  { id: 'infra', name: 'Infrastructure', icon: 'server' },
  { id: 'servers', name: 'Servers', icon: 'gamepad' },
  { id: 'people', name: 'People', icon: 'users' },
  { id: 'platform', name: 'Platform', icon: 'settings' },
]

for (const it of adminPages) sidebar.add({ id: it.id, label: it.n, icon: it.i, area: 'admin', group: it.group, href: it.to, perm: it.perm, count: it.count, alert: it.alert, visible: it.visible })

export const adminGroups = computed<NavGroup[]>(() =>
  sidebarGroups('admin', groups).map((g) => ({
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

export const intent = reactive<{ status?: string; node?: string; owner?: string; role?: string; invite?: boolean; add?: boolean }>({})

export function goWith(to: string, i: typeof intent) {
  Object.assign(intent, i)
  go(to)
}

export function take<K extends keyof typeof intent>(k: K) {
  const v = intent[k]
  delete intent[k]
  return v
}
