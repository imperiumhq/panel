<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import AppShell from './AppShell.vue'
import Loaded from '../components/skel/Loaded.vue'
import HomeSkel from './skel/HomeSkel.vue'
import NotesSkel from './skel/NotesSkel.vue'
import { root } from '../lib/app/route'
import { usePageTransition } from '../lib/motion'
import { views, warm, whenQuiet } from './views'

const shelled = new Set(['home', 'notifications', 'account'])
const inShell = computed(() => !!root.value && shelled.has(root.value))
const view = computed(() => (root.value ? views[root.value] : null))
const pt = usePageTransition({ scroll: true })

watch(root, (now, was) => {
  if (!(now && was && shelled.has(now) && shelled.has(was))) window.scrollTo({ top: 0, behavior: 'instant' })
})

onMounted(() => whenQuiet(() => (['home', 'notifications', 'account'] as const).forEach((k) => warm(views[k]))))
</script>

<template>
  <AppShell v-if="inShell" host>
    <Transition v-bind="pt">
      <Loaded v-if="root === 'home' || root === 'notifications'" :key="root">
        <template #skeleton>
          <HomeSkel v-if="root === 'home'" />
          <NotesSkel v-else />
        </template>
        <component :is="view" />
      </Loaded>
      <component :is="view" v-else :key="root" />
    </Transition>
  </AppShell>
  <component :is="view" v-else-if="view" />
</template>
