<script setup lang="ts">
import { computed } from 'vue'
import Ico, { type IconRole } from '../../../components/Ico.vue'

const props = defineProps<{ tone: string }>()

const look = computed<[IconRole, string]>(() => {
  const t = props.tone
  if (t.includes('bg-good')) return ['check', 'text-good']
  if (t.includes('bg-bad')) return ['warning', 'text-bad']
  if (t.includes('bg-warn')) return ['hourglass', 'text-warn']
  if (t.includes('bg-accent')) return ['restart', 'text-accent spin']
  return ['stop', 'text-ink-3']
})
</script>

<template>
  <Ico :name="look[0]" class="shrink-0 text-[13px]" :class="look[1]" aria-hidden="true" />
</template>

<style scoped>
.spin {
  animation: spin 1.6s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
