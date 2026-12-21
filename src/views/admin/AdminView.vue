<script setup lang="ts">
import { computed, defineAsyncComponent, watch, type Component } from 'vue'
import AdminShell from '../../shell/admin/AdminShell.vue'
import { currentItem, section, sub } from '../../lib/admin/nav'
import { pageFor, type Loader } from '../../lib/admin/areas'
import { usePageTransition } from '../../lib/motion'
import { adminState, canAdmin } from '../../lib/api/admin'
import { rightsIn, type AdminPermission } from '../../lib/api/contract'
import { brand } from '../../lib/brand'
import Ico from '../../components/Ico.vue'
import NotLive from '../../shell/admin/ui/NotLive.vue'
import SkelTable from '../../shell/admin/ui/SkelTable.vue'
import SkelHead from '../../shell/admin/ui/SkelHead.vue'
import PluginMount from '../../components/plugins/PluginMount.vue'
import PageHead from '../../shell/admin/ui/PageHead.vue'
import { pages as pluginPages } from '../../lib/plugins/registry'
import { isPluginPage } from '../../lib/nav'
import { warm } from '../../shell/views'

const made = new Map<Loader, Component>()
const lazy = (f: Loader) => {
  if (!made.has(f)) made.set(f, defineAsyncComponent(f))
  return made.get(f)!
}

const entry = computed(() => pageFor(section.value))
const view = computed(() => {
  const e = entry.value
  const f = sub.value && e?.open ? e.open(sub.value) : e?.page
  return f && lazy(f)
})

watch(view, (v) => v && warm(v), { immediate: true })

const key = computed(() => (entry.value?.open ? `${section.value}/${sub.value}` : section.value))
const detail = computed(() => (sub.value ? (entry.value?.title?.(sub.value) ?? (entry.value?.open ? sub.value : '')) : ''))

const pluginPage = computed(() => (isPluginPage(section.value) ? (pluginPages.find(section.value) ?? null) : undefined))
const missing = computed(() => !view.value && pluginPage.value === undefined)
const name = computed(() => (missing.value ? 'Page not found' : currentItem.value.n))

const crumbs = computed(() => {
  const out: { n: string; to?: string }[] = [{ n: 'Admin', to: 'admin' }]
  if (section.value) out.push({ n: name.value, to: `admin/${section.value}` })
  else out.push({ n: 'Overview' })
  if (detail.value) out.push({ n: detail.value })
  return out
})

const pt = usePageTransition({ scroll: true })
const area = computed(() => (section.value ? currentItem.value.perm : 'admin.overview') ?? 'admin')
const needed = computed(() => (sub.value && entry.value?.needs?.(sub.value)) || area.value)
const blocked = computed(() => !missing.value && !canAdmin(needed.value as AdminPermission))
const looking = computed(() => {
  const own = area.value.endsWith('.read') ? rightsIn(area.value.slice(0, -5)).filter((r) => r !== area.value) : []
  return own.length > 0 && !own.some((r) => canAdmin(r))
})

watch(
  () => [name.value, detail.value],
  () => (document.title = `${detail.value || name.value} · Admin · ${brand.name}`),
  { immediate: true },
)
</script>

<template>
  <AdminShell :crumbs="crumbs">
    <p v-if="adminState.loaded && !missing && !blocked && looking" class="flex items-center gap-2 pt-5 text-[12.5px] text-ink-2"><Ico name="eye" class="shrink-0 text-[13px]" />Your role can look at this page, not change it.</p>
    <Transition v-bind="pt">
      <div v-if="!adminState.loaded" key="loading" class="pt-9"><SkelHead /><SkelTable /></div>
      <NotLive v-else-if="blocked" :key="`no-${section}`" :title="currentItem.n" heading="Not part of your role" body="Ask an admin to add this area to your role under Admin, Roles." />
      <div v-else-if="pluginPage !== undefined" :key="section">
        <PageHead :title="pluginPage?.title ?? 'Plugin'" />
        <PluginMount :entry="pluginPage ?? undefined" :missing="pluginPage ? undefined : section" />
      </div>
      <component :is="view" v-else-if="view" :key="key" />
      <NotLive v-else :key="`none-${section}`" title="Page not found" heading="Nothing lives at this address" body="The link may be old, or the page was moved." />
    </Transition>
  </AdminShell>
</template>
