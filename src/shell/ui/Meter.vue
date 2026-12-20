<script setup lang="ts">
withDefaults(defineProps<{ value: number; tone?: string }>(), { tone: '' })
</script>

<template>
  <span class="relative block h-1 overflow-hidden rounded-full well-fill">
    <span
      class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-[var(--ease-out-soft)]"
      :class="tone || (value > 85 ? 'bg-bad' : value > 70 ? 'bg-warn' : 'bg-ink-2')"
      :style="{ width: `${Math.max(0, Math.min(100, value))}%` }"
    />
  </span>
</template>
