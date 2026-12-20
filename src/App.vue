<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, watch } from 'vue'
import TweaksPanel from './components/TweaksPanel.vue'
import Toasts from './components/ui/Toasts.vue'
import { startMock } from './lib/mock'
import AppRoot from './shell/AppRoot.vue'
import { root } from './lib/app/route'
import { servers } from './lib/app/data'
import { live } from './lib/api/client'
import { booted } from './lib/api/session'
import { startLive } from './lib/api/sync'
import { tweaks } from './lib/tweaks'

const NewPanel = defineAsyncComponent(() => import('./components/NewPanel.vue'))

startMock()
if (live) startLive()

const ready = computed(() => booted.value && (!live || !!root.value || servers.length > 0))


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
  <template v-if="ready">
    <AppRoot v-if="root" />
    <NewPanel v-else :key="tweaks.layout" :layout="tweaks.layout" />
  </template>

  <TweaksPanel />
  <Toasts />
</template>
