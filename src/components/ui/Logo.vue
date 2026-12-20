<script setup lang="ts">
withDefaults(defineProps<{ size?: number; tile?: boolean }>(), { size: 26, tile: true })
</script>

<template>
  <span
    v-if="tile"
    class="grid shrink-0 place-items-center rounded-[calc(var(--r-ctl)-0.5px)] bg-accent text-white"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <svg viewBox="0 0 16 16" fill="currentColor" :width="size - 10" :height="size - 10" aria-hidden="true">
      <path d="M1 2a1 1 0 0 1 1-1H7V12H2a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1H4V4H2a1 1 0 0 1-1-1Z" />
      <path d="M15 5a1 1 0 0 0-1-1H9V15H14a1 1 0 0 0 1-1V13a1 1 0 0 0-1-1H12V7H14a1 1 0 0 0 1-1Z" />
    </svg>
  </span>
  <svg v-else viewBox="0 0 64 64" fill="currentColor" class="shrink-0 text-ink" :width="size" :height="size" aria-hidden="true">
    <path d="M14 6H28a2 2 0 0 1 2 2V50a2 2 0 0 1-2 2H14a4 4 0 0 1-4-4v-3a4 4 0 0 1 4-4h4a3 3 0 0 0 3-3V20a3 3 0 0 0-3-3h-4a4 4 0 0 1-4-4v-3a4 4 0 0 1 4-4Z" />
    <path d="M50 12H36a2 2 0 0 0-2 2V56a2 2 0 0 0 2 2H50a4 4 0 0 0 4-4v-3a4 4 0 0 0-4-4h-4a3 3 0 0 1-3-3V26a3 3 0 0 1 3-3h4a4 4 0 0 0 4-4v-3a4 4 0 0 0-4-4Z" />
  </svg>
</template>
