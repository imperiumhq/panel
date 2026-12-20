<script setup lang="ts">
import Ico from '../components/Ico.vue'
import PluginMount from '../components/plugins/PluginMount.vue'
import { section, type SettingsSection } from '../lib/nav'
import { settings } from '../lib/plugins/registry'
import './settings/index'
import { computed, ref, watchEffect } from 'vue'
import { useGlide } from '../lib/glide'

const shownSections = computed(() => settings.list((e) => e.area === 'server'))
const active = computed(() => shownSections.value.find((e) => e.id === section.value))
const side = ref<HTMLElement>()
const at = computed(() => shownSections.value.findIndex((e) => e.id === section.value))
const g = useGlide(side, '[data-glide]', at)

watchEffect(() => {
  if (!shownSections.value.some((e) => e.id === section.value) && !section.value.startsWith('p:')) section.value = 'General'
})
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[196px_minmax(0,1fr)]">
    <nav ref="side" class="relative -m-1 flex gap-0.5 overflow-x-auto p-1 [scrollbar-width:none] lg:sticky lg:top-[72px] lg:h-max lg:flex-col" :class="g.cls.value" @pointerleave="g.leave">
      <span class="glide-shade rounded-[var(--r-ctl)]" :style="g.shade.value" />
      <span class="glide-pill rounded-[var(--r-ctl)] bg-ground shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.05)]" :style="at < 0 ? { opacity: 0 } : g.pill.value" />
      <template v-for="(s, i) in shownSections" :key="s.id">
        <span v-if="s.sep" class="mx-2 my-1.5 hidden h-px bg-line lg:block" />
        <button
          data-glide
          class="glide-item flex h-8 shrink-0 items-center gap-2.5 rounded-[var(--r-ctl)] px-2.5 text-left text-[13px] font-medium transition-colors"
          :class="section === s.id ? 'text-ink' : 'text-ink-2 hover:text-ink'"
          @pointerenter="g.over($event, i)"
          @pointerdown="g.down(i)"
          @click="section = s.id as SettingsSection"
        >
          <Ico :name="s.icon" class="text-[15px]" :class="section === s.id ? (s.danger ? 'text-bad' : 'text-accent') : 'text-ink-3'" />
          {{ s.title }}
        </button>
      </template>
    </nav>
    <div class="@container min-w-0">
      <Transition name="tab" mode="out-in">
        <component :is="active.mount.component" v-if="active && active.owner === 'core' && active.mount.kind === 'component'" :key="active.id" />
        <PluginMount v-else-if="active" :key="active.id" :entry="active" />
        <PluginMount v-else :key="section" :missing="section" />
      </Transition>
    </div>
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
