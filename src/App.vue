<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, watch } from 'vue'
import DemoBar from './components/DemoBar.vue'
import TweaksPanel from './components/TweaksPanel.vue'
import Toasts from './components/ui/Toasts.vue'
import PluginDialogs from './components/plugins/PluginDialogs.vue'
import { startPlugins } from './lib/plugins/host'
import AppRoot from './shell/AppRoot.vue'
import { root } from './lib/app/route'
import { servers } from './lib/app/data'
import { loadDemo } from './lib/api/demo'
import { booted } from './lib/api/session'
import { start } from './lib/api/sync'
import { tweaks } from './lib/tweaks'

const NewPanel = defineAsyncComponent(() => import('./components/NewPanel.vue'))

void loadDemo()
start()
startPlugins()

const ready = computed(() => booted.value && (!!root.value || servers.length > 0))

watch(
  () => !!root.value,
  () => window.scrollTo({ top: 0, behavior: 'instant' }),
)

onMounted(() => {
  const warm = () => (NewPanel as { __asyncLoader?: () => Promise<unknown> }).__asyncLoader?.()
  if ('requestIdleCallback' in window) requestIdleCallback(warm)
  else setTimeout(warm, 300)
})
</script>

<template>
  <DemoBar />
  <template v-if="ready">
    <AppRoot v-if="root" />
    <NewPanel v-else :key="tweaks.layout" :layout="tweaks.layout" />
  </template>

  <TweaksPanel />
  <Toasts />
  <PluginDialogs />
</template>
