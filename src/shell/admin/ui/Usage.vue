<script setup lang="ts">
import Meter from '../../ui/Meter.vue'
defineProps<{ label?: string; value: number; text: string; off?: boolean }>()
</script>

<template>
  <div class="min-w-0">
    <div class="mb-1.5 flex justify-between gap-2 text-[11.5px]">
      <span v-if="label" class="text-ink-3">{{ label }}</span>
      <span class="num truncate" :class="label ? 'text-ink-2' : 'text-[12px] text-ink-2'">{{ off ? '–' : text }}</span>
    </div>
    <Meter :value="off ? 0 : value" />
  </div>
</template>
