<script setup lang="ts">
import { ref, watch } from 'vue'
import Pix from './Pix.vue'

const props = withDefaults(defineProps<{ src?: string; seed: string; size?: number }>(), { size: 44 })
const failed = ref(false)
const loaded = ref(false)
watch(
  () => props.src,
  () => ((failed.value = false), (loaded.value = false)),
)
</script>

<template>
  <span class="relative block shrink-0 overflow-hidden rounded-[calc(var(--r-inner)+2px)] bg-surface shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-ink)_8%,transparent)]" :style="{ width: `${size}px`, height: `${size}px` }">
    <img
      v-if="src && !failed"
      :src="src"
      alt=""
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      class="size-full object-cover transition-opacity duration-300 [image-rendering:auto]"
      :class="loaded ? 'opacity-100' : 'opacity-0'"
      @load="loaded = true"
      @error="failed = true"
    />
    <Pix v-else :seed="seed" :size="size" />
    <span class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-ink)_8%,transparent)]" />
  </span>
</template>
