<script setup lang="ts">
import { computed, defineAsyncComponent, watch, type Component } from 'vue'
import AdminShell from '../../shell/admin/AdminShell.vue'
import { currentItem, section, sub } from '../../lib/admin/nav'
import { nodeOf, serverOf, templateOf, userOf, roles } from '../../lib/admin/data'
import { updates } from '../../lib/admin/updates'
import { usePageTransition } from '../../lib/motion'
import { adminState, canAdmin } from '../../lib/api/admin'
import { brand } from '../../lib/brand'
import NotLive from '../../shell/admin/ui/NotLive.vue'
import SkelTable from '../../shell/admin/ui/SkelTable.vue'
import SkelHead from '../../shell/admin/ui/SkelHead.vue'
import PluginMount from '../../components/plugins/PluginMount.vue'
import PageHead from '../../shell/admin/ui/PageHead.vue'
import { pages as pluginPages } from '../../lib/plugins/registry'
import { isPluginPage } from '../../lib/nav'
import { warm } from '../../shell/views'

const offline = ['store', 'domains', 'integrations', 'api', 'announcements']

const lazy = (f: () => Promise<{ default: unknown }>) => defineAsyncComponent(f as never)

const pages = {
  overview: lazy(() => import('./OverviewPage.vue')),
  nodes: lazy(() => import('./nodes/NodesPage.vue')),
  nodeNew: lazy(() => import('./nodes/NodeAddPage.vue')),
  node: lazy(() => import('./nodes/NodePage.vue')),
  locations: lazy(() => import('./infra/LocationsPage.vue')),
  databases: lazy(() => import('./infra/DbHostsPage.vue')),
  mounts: lazy(() => import('./infra/MountsPage.vue')),
  storage: lazy(() => import('./infra/StoragePage.vue')),
  servers: lazy(() => import('./servers/ServersPage.vue')),
  server: lazy(() => import('./servers/ServerPage.vue')),
  serverNew: lazy(() => import('./servers/CreateServerPage.vue')),
  templates: lazy(() => import('./templates/TemplatesPage.vue')),
  template: lazy(() => import('./templates/TemplatePage.vue')),
  templateImport: lazy(() => import('./templates/ImportPage.vue')),
  users: lazy(() => import('./people/UsersPage.vue')),
  user: lazy(() => import('./people/UserPage.vue')),
  roles: lazy(() => import('./people/RolesPage.vue')),
  settings: lazy(() => import('./platform/SettingsPage.vue')),
  audit: lazy(() => import('./platform/AuditPage.vue')),
  license: lazy(() => import('./platform/LicensePage.vue')),
  plugins: lazy(() => import('./platform/PluginsPage.vue')),
  updates: lazy(() => import('./platform/UpdatesPage.vue')),
  themes: lazy(() => import('./platform/ThemesPage.vue')),
}

const which = computed<keyof typeof pages>(() => {
  const s = section.value
  const id = sub.value
  if (s === 'nodes') return id === 'new' ? 'nodeNew' : id ? 'node' : 'nodes'
  if (s === 'servers') return id === 'new' ? 'serverNew' : id ? 'server' : 'servers'
  if (s === 'templates') return id === 'import' ? 'templateImport' : id ? 'template' : 'templates'
  if (s === 'users') return id ? 'user' : 'users'
  if (s === 'updates' && updates.hidden) return 'overview'
  if (s in pages) return s as keyof typeof pages
  return 'overview'
})

watch(which, (w) => warm(pages[w] as Component), { immediate: true })

const key = computed(() => (['nodes', 'servers', 'templates', 'users'].includes(section.value) ? `${section.value}/${sub.value}` : section.value))

const detail = computed(() => {
  const s = section.value
  const id = sub.value
  if (!id) return ''
  if (s === 'nodes') return id === 'new' ? 'Add a node' : (nodeOf(id)?.name ?? id)
  if (s === 'servers') return id === 'new' ? 'Create a server' : (serverOf(id)?.name ?? id)
  if (s === 'templates') return id === 'import' ? 'Import an egg' : (templateOf(id)?.name ?? id)
  if (s === 'users') return userOf(Number(id))?.name ?? id
  if (s === 'roles') return roles.find((r) => r.id === id)?.name ?? ''
  return ''
})

const crumbs = computed(() => {
  const out: { n: string; to?: string }[] = [{ n: 'Admin', to: 'admin' }]
  if (section.value) out.push({ n: currentItem.value.n, to: `admin/${section.value}` })
  else out.push({ n: 'Overview' })
  if (detail.value && section.value !== 'settings') out.push({ n: detail.value })
  return out
})

const pluginPage = computed(() => (isPluginPage(section.value) ? (pluginPages.find(section.value) ?? null) : undefined))
const pt = usePageTransition({ scroll: true })
const blocked = computed(() => !canAdmin(((section.value ? currentItem.value.perm : 'admin.overview') ?? 'admin') as never))

watch(
  () => [section.value, detail.value],
  () => (document.title = `${detail.value || currentItem.value.n} · Admin · ${brand.name}`),
  { immediate: true },
)
</script>

<template>
  <AdminShell :crumbs="crumbs">
    <Transition v-bind="pt">
      <div v-if="!adminState.loaded" key="loading" class="pt-9"><SkelHead /><SkelTable /></div>
      <NotLive v-else-if="blocked" :key="`no-${section}`" :title="currentItem.n" heading="Not part of your role" body="Ask an admin to add this area to your role under Admin, Roles." />
      <NotLive v-else-if="offline.includes(section)" :key="`off-${section}`" :title="currentItem.n" />
      <div v-else-if="pluginPage !== undefined" :key="section">
        <PageHead :title="pluginPage?.title ?? 'Plugin'" />
        <PluginMount :entry="pluginPage ?? undefined" :missing="pluginPage ? undefined : section" />
      </div>
      <component :is="pages[which]" v-else :key="key" />
    </Transition>
  </AdminShell>
</template>
