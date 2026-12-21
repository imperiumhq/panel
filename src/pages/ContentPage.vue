<script setup lang="ts">
import Seg from '../components/ui/Seg.vue'
import AddonsPage from './AddonsPage.vue'
import ModpacksPage from './ModpacksPage.vue'
import VersionsPage from './VersionsPage.vue'
import DatapacksPage from './minecraft/DatapacksPage.vue'
import WorkshopPage from './steam/WorkshopPage.vue'
import WorldsPage from './WorldsPage.vue'
import { mods, plugins } from '../lib/data'
import { content } from '../lib/nav'
import { computed, watchEffect } from 'vue'
import { current } from '../lib/app/data'
import RustPluginsPage from './rust/PluginsPage.vue'
import ResourcesPage from './fivem/ResourcesPage.vue'
import type { ContentTab } from '../lib/nav'
import { installed, loadInstalled } from '../lib/api/content'
import { isProxy, runsMods, runsPlugins } from '../lib/features'
import { watch } from 'vue'

watch(
  () => current().id,
  (id) => {
    if (current().game !== 'minecraft') return
    loadInstalled(id, 'plugin', plugins)
    loadInstalled(id, 'mod', mods)
  },
  { immediate: true },
)
const count = (k: 'plugin' | 'mod') => installed.rows[k].length

const hints: Partial<Record<ContentTab, string>> = {
  Plugins: 'From Modrinth and Hangar, kept up to date',
  Mods: 'From Modrinth, one click to install',
  Modpacks: 'Whole packs from Modrinth, server files only',
  Versions: 'Paper, Purpur, Fabric, NeoForge and more',
  Worlds: 'Upload, reset and swap worlds',
  Datapacks: 'Vanilla datapacks for every world, from Modrinth',
  Workshop: 'Steam Workshop addons and collections',
  Resources: 'Everything in your resources folder, and what starts with the server',
}

const tabs = computed<{ id: ContentTab; label: string; count?: number }[]>(() => {
  const { game, loader } = current()
  if (game === 'fivem') return [{ id: 'Resources', label: 'Resources' }]
  if (game === 'gmod') return [{ id: 'Workshop', label: 'Workshop' }]
  if (game === 'rust') return [{ id: 'Plugins', label: 'Plugins' }]
  const proxy = isProxy(loader)
  const plugs = runsPlugins(loader) || count('plugin') > 0
  const mod = runsMods(loader) || count('mod') > 0
  return [
    ...(plugs || !mod ? [{ id: 'Plugins' as const, label: 'Plugins', count: count('plugin') || undefined }] : []),
    ...(mod || !plugs ? [{ id: 'Mods' as const, label: 'Mods', count: count('mod') || undefined }] : []),
    ...(proxy ? [] : [{ id: 'Modpacks' as const, label: 'Modpacks' }]),
    { id: 'Versions', label: 'Versions' },
    ...(proxy ? [] : [{ id: 'Worlds' as const, label: 'Worlds' }, { id: 'Datapacks' as const, label: 'Datapacks' }]),
  ]
})

watchEffect(() => {
  if (!tabs.value.some((t) => t.id === content.value)) content.value = tabs.value[0].id
})
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <div class="-m-1 max-w-full overflow-x-auto p-1 [scrollbar-width:none]">
        <Seg :key="current().game" v-model="content" size="md" :options="tabs" />
      </div>
      <span class="text-[12.5px] text-ink-2">{{ current().game === 'rust' && content === 'Plugins' ? 'From uMod, checked against its checksums' : hints[content] }}</span>
    </div>
    <Transition name="tab" mode="out-in">
      <RustPluginsPage v-if="content === 'Plugins' && current().game === 'rust'" key="rust-plugins" />
      <AddonsPage v-else-if="content === 'Plugins'" key="plugins" kind="plugins" />
      <AddonsPage v-else-if="content === 'Mods'" key="mods" kind="mods" />
      <ModpacksPage v-else-if="content === 'Modpacks'" key="modpacks" />
      <VersionsPage v-else-if="content === 'Versions'" key="versions" />
      <WorldsPage v-else-if="content === 'Worlds'" key="worlds" />
      <DatapacksPage v-else-if="content === 'Datapacks'" key="datapacks" />
      <WorkshopPage v-else-if="content === 'Workshop'" key="workshop" />
      <ResourcesPage v-else key="resources" />
    </Transition>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.16s,
    transform 0.24s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
</style>
