<script setup lang="ts">
import { computed, defineAsyncComponent, watch } from 'vue'
import DemoBar from './components/DemoBar.vue'
import TweaksPanel from './components/TweaksPanel.vue'
import Toasts from './components/ui/Toasts.vue'
import PluginDialogs from './components/plugins/PluginDialogs.vue'
import ActingBar from './shell/ui/ActingBar.vue'
import { startPlugins } from './lib/plugins/host'
import AppRoot from './shell/AppRoot.vue'
import { views, warm, whenQuiet } from './shell/views'
import { root } from './lib/app/route'
import { current } from './lib/app/data'
import { loadDemo } from './lib/api/demo'
import { booted } from './lib/api/session'
import { start } from './lib/api/sync'
import { tweaks } from './lib/tweaks'

const NewPanel = defineAsyncComponent(() => import('./components/NewPanel.vue'))

void loadDemo()
start()
startPlugins()

const ready = computed(() => booted.value && (!!root.value || !!current().name))

watch(
  () => !!root.value,
  () => window.scrollTo({ top: 0, behavior: 'instant' }),
)

warm(root.value ? views[root.value] : NewPanel)
watch(ready, (r) => r && whenQuiet(() => warm(NewPanel)), { immediate: true })
</script>

<template>
  <DemoBar />
  <ActingBar />
  <template v-if="ready">
    <AppRoot v-if="root" />
    <NewPanel v-else :key="tweaks.layout" :layout="tweaks.layout" />
  </template>

  <TweaksPanel />
  <Toasts />
  <PluginDialogs />
</template>
