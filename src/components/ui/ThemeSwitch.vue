<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGlide } from '../../lib/glide'
import Ico from '../Ico.vue'
import { tweaks } from '../../lib/tweaks'

const modes = [
  { id: 'light', icon: 'sun', label: 'Light' },
  { id: 'dark', icon: 'moon', label: 'Dark' },
  { id: 'system', icon: 'monitor', label: 'Match system' },
] as const

const at = computed(() => modes.findIndex((m) => m.id === tweaks.theme))
const track = ref<HTMLDivElement>()
const g = useGlide(track, '[data-glide]', at)
</script>

<template>
  <div ref="track" class="relative flex h-8 items-center rounded-[var(--r-ctl)] p-[3px] well-fill" :class="g.cls.value" role="radiogroup" aria-label="Theme" @pointerleave="g.leave">
    <span class="glide-shade rounded-[calc(var(--r-ctl)-2px)]" :style="g.shade.value" />
    <span class="glide-pill rounded-[calc(var(--r-ctl)-2px)] bg-ground shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-ink)_16%,transparent),0_1px_2px_rgb(0_0_0/0.1)]" :style="g.pill.value" />
    <button
      v-for="(m, i) in modes"
      :key="m.id"
      data-glide
      role="radio"
      :aria-checked="tweaks.theme === m.id"
      :title="m.label"
      class="glide-item grid h-[26px] w-[28px] place-items-center transition-colors"
      :class="tweaks.theme === m.id ? 'text-ink' : 'text-ink-3 hover:text-ink-2'"
      @pointerenter="g.over($event, i)"
      @pointerdown="g.down(i)"
      @click="tweaks.theme = m.id"
    >
      <Ico :name="m.icon" class="text-[14px]" />
    </button>
  </div>
</template>
