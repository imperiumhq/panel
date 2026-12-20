<script setup lang="ts">
import { computed } from 'vue'
import { qr } from '../../lib/qr'

const props = withDefaults(defineProps<{ seed: string; size?: number; text?: string }>(), { size: 168 })
const N = 25

const real = computed(() => {
  if (!props.text) return null
  const m = qr(props.text)
  const out: [number, number][] = []
  m.forEach((row, y) => row.forEach((on, x) => on && out.push([x, y])))
  return { n: m.length, cells: out }
})

const cells = computed(() => {
  let h = 2166136261
  for (const c of props.seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const rnd = () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return (h >>> 0) / 4294967296
  }
  const finder = (x: number, y: number) => [[0, 0], [N - 7, 0], [0, N - 7]].some(([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7)
  const out: [number, number][] = []
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!finder(x, y) && (y === 6 || x === 6 ? (x + y) % 2 === 0 : rnd() > 0.52)) out.push([x, y])
  return out
})
const finders = [[0, 0], [N - 7, 0], [0, N - 7]]
</script>

<template>
  <svg v-if="real" :width="size" :height="size" :viewBox="`-3 -3 ${real.n + 6} ${real.n + 6}`" shape-rendering="crispEdges" class="shrink-0 rounded-[var(--r-inner)] bg-white" aria-label="QR code">
    <rect v-for="([x, y], i) in real.cells" :key="i" :x="x" :y="y" width="1" height="1" fill="#171717" />
  </svg>
  <svg v-else :width="size" :height="size" :viewBox="`-2 -2 ${N + 4} ${N + 4}`" shape-rendering="crispEdges" class="shrink-0 rounded-[var(--r-inner)] bg-white" aria-label="QR code">
    <rect v-for="([x, y], i) in cells" :key="i" :x="x" :y="y" width="1" height="1" fill="#171717" />
    <g v-for="([x, y], i) in finders" :key="`f${i}`">
      <rect :x="x" :y="y" width="7" height="7" fill="#171717" />
      <rect :x="x + 1" :y="y + 1" width="5" height="5" fill="#fff" />
      <rect :x="x + 2" :y="y + 2" width="3" height="3" fill="#171717" />
    </g>
  </svg>
</template>
