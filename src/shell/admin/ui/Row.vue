<script setup lang="ts">
defineProps<{ label: string; hint?: string; stack?: boolean }>()
</script>

<template>
  <div class="grid gap-x-8 gap-y-2.5 px-5 py-4" :class="stack ? '' : 'sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:items-start'">
    <div class="min-w-0">
      <div class="text-[13px] font-medium">{{ label }}</div>
      <div v-if="hint" class="mt-0.5 text-[12.5px] leading-[18px] text-ink-3">{{ hint }}</div>
    </div>
    <div class="min-w-0"><slot /></div>
  </div>
</template>
