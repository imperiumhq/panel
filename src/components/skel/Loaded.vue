<script setup lang="ts">
import { computed } from 'vue'
import { useLoad } from '../../lib/load'

const props = withDefaults(defineProps<{ id: string; ms?: number; until?: boolean }>(), { until: true })
const timer = useLoad(props.id, props.ms)
const ready = computed(() => timer.value && props.until)
</script>

<template>
  <div class="loaded grid">
    <Transition name="sk-out">
      <div v-if="!ready" class="loaded-cell pointer-events-none" aria-busy="true" aria-label="Loading"><slot name="skeleton" /></div>
    </Transition>
    <Transition name="sk-in">
      <div v-if="ready" class="loaded-cell min-w-0"><slot /></div>
    </Transition>
  </div>
</template>

<style scoped>
.loaded > .loaded-cell {
  grid-area: 1 / 1;
}
.sk-out-leave-active {
  transition: opacity 0.22s var(--ease-out-soft);
}
.sk-out-leave-to {
  opacity: 0;
}
.sk-in-enter-active {
  transition: opacity 0.28s var(--ease-out-soft);
}
.sk-in-enter-from {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .sk-out-leave-active,
  .sk-in-enter-active {
    transition-duration: 0.01s;
  }
}
</style>
