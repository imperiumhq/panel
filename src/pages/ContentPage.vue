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
import { worlds } from '../lib/server'
import { computed, watchEffect } from 'vue'
import { current } from '../lib/app/data'
import { resources } from '../lib/fivem'
import BuildPage from './fivem/BuildPage.vue'
import RustPluginsPage from './rust/PluginsPage.vue'
import WipesPage from './rust/WipesPage.vue'
import FrameworkPage from './rust/FrameworkPage.vue'
import { rust } from '../lib/rust'
import RecipesPage from './fivem/RecipesPage.vue'
import ResourcesPage from './fivem/ResourcesPage.vue'
import type { ContentTab } from '../lib/nav'
import { live } from '../lib/api/client'
import { installed, loadInstalled } from '../lib/api/content'
import { watch } from 'vue'

watch(
  () => current().id,
  (id) => {
    if (!live || current().game !== 'minecraft') return
    loadInstalled(id, 'plugin', plugins)
    loadInstalled(id, 'mod', mods)
  },
  { immediate: true },
)
const count = (k: 'plugin' | 'mod') => (live ? installed.rows[k].length : (k === 'plugin' ? plugins : mods).filter((a) => a.installed).length)

const hints: Record<ContentTab, string> = {
  Plugins: 'Hangar, Spigot and Polymart, kept up to date',
  Mods: 'Modrinth and CurseForge, one click to install',
  Modpacks: 'Whole packs from Modrinth and CurseForge, server files only',
  Versions: 'Paper, Purpur, Fabric, NeoForge and more',
  Worlds: 'Upload, reset and swap worlds',
  Datapacks: 'Vanilla datapacks for every world, from Modrinth',
  Workshop: 'Steam Workshop addons and collections',
  Resources: 'Everything in your resources folder, and what starts with the server',
  Recipes: 'A whole framework in one go',
  'Server build': 'FXServer and GTA V game builds',
  Wipes: 'Map and blueprint wipes, now or on a schedule',
  Framework: 'Oxide or Carbon, and extensions',
}

const tabs = computed<{ id: ContentTab; label: string; count?: number }[]>(() => {
  if (current().game === 'fivem')
    return [
      { id: 'Resources', label: 'Resources', count: resources.length },
      { id: 'Recipes', label: 'Recipes' },
      { id: 'Server build', label: 'Server build' },
    ]
  if (current().game === 'gmod') return [{ id: 'Workshop', label: 'Workshop' }]
  if (current().game === 'rust')
    return [
      { id: 'Plugins', label: 'Plugins', count: rust.plugins.length },
      { id: 'Wipes', label: 'Wipes' },
      { id: 'Framework', label: 'Framework' },
    ]
  return [
    { id: 'Plugins', label: 'Plugins', count: count('plugin') },
    { id: 'Mods', label: 'Mods', count: count('mod') || undefined },
    { id: 'Modpacks', label: 'Modpacks' },
    { id: 'Versions', label: 'Versions' },
    { id: 'Worlds', label: 'Worlds', count: worlds.length },
    { id: 'Datapacks', label: 'Datapacks' },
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
      <span class="text-[12.5px] text-ink-3">{{ current().game === 'rust' && content === 'Plugins' ? 'From uMod, checked against its checksums' : hints[content] }}</span>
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
      <ResourcesPage v-else-if="content === 'Resources'" key="resources" />
      <RecipesPage v-else-if="content === 'Recipes'" key="recipes" />
      <BuildPage v-else-if="content === 'Server build'" key="build" />
      <WipesPage v-else-if="content === 'Wipes'" key="wipes" />
      <FrameworkPage v-else key="framework" />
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
