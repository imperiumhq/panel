<script setup lang="ts">
import { computed } from 'vue'
import { qr } from '../../lib/qr'

const props = withDefaults(defineProps<{ text: string; size?: number }>(), { size: 168 })

const grid = computed(() => {
  const m = qr(props.text)
  const out: [number, number][] = []
  m.forEach((row, y) => row.forEach((on, x) => on && out.push([x, y])))
  return { n: m.length, cells: out }
})
</script>

<template>
  <svg :width="size" :height="size" :viewBox="`-3 -3 ${grid.n + 6} ${grid.n + 6}`" shape-rendering="crispEdges" class="shrink-0 rounded-[var(--r-inner)] bg-white" aria-label="QR code">
    <rect v-for="([x, y], i) in grid.cells" :key="i" :x="x" :y="y" width="1" height="1" fill="#171717" />
  </svg>
</template>
