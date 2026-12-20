<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ seed: string; size?: number }>(), { size: 40 })

const cells = computed(() => {
  let h = 2166136261
  for (const c of props.seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const bits: boolean[] = []
  for (let i = 0; i < 15; i++) bits.push(((h >>> i) & 1) === 1)
  const hue = Math.abs(h % 360)
  const out: { x: number; y: number }[] = []
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 3; x++)
      if (bits[y * 3 + x]) {
        out.push({ x, y })
        if (x < 2) out.push({ x: 4 - x, y })
      }
  return { out, fg: `oklch(0.62 0.17 ${hue})`, bg: `oklch(0.95 0.04 ${hue})` }
})
</script>

<template>
  <svg :width="size" :height="size" viewBox="-1 -1 7 7" class="shrink-0 rounded-[var(--r-inner)]" shape-rendering="crispEdges" :style="{ background: cells.bg }">
    <rect v-for="(c, i) in cells.out" :key="i" :x="c.x" :y="c.y" width="1" height="1" :fill="cells.fg" />
  </svg>
</template>
