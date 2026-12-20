<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ seed: string; dim: 'overworld' | 'nether' | 'end' | 'custom'; flat?: boolean; n?: number; size?: number }>(), { n: 16, size: 40 })

function rng(seed: string) {
  let s = [...seed].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 2166136261)
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let x = Math.imul(s ^ (s >>> 15), 1 | s)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const palettes = {
  overworld: ['#2f6db5', '#3b82c9', '#d9c98a', '#6aa84f', '#5a9a40', '#4a8a35', '#3d7a2c', '#8a8a80'],
  nether: ['#d2691e', '#e8862b', '#7a2a24', '#8b3328', '#6e2420', '#a03c2c', '#5a1e1a', '#3e1513'],
  end: ['#0d0d12', '#0d0d12', '#0d0d12', '#d9d6a3', '#e3e0b0', '#cfcb92', '#c2be84', '#2a2236'],
  custom: ['#6aa84f', '#6aa84f', '#5a9a40', '#6aa84f', '#7bb85e', '#6aa84f', '#5a9a40', '#6aa84f'],
}

const cells = computed(() => {
  const r = rng(props.seed + props.dim)
  const g = 5
  const grid = Array.from({ length: g * g }, () => r())
  const at = (x: number, y: number) => grid[Math.min(g - 1, y) * g + Math.min(g - 1, x)]
  const pal = palettes[props.dim]
  const out: { x: number; y: number; c: string }[] = []
  for (let y = 0; y < props.n; y++)
    for (let x = 0; x < props.n; x++) {
      if (props.flat) {
        out.push({ x, y, c: (x * 7 + y * 13) % 11 === 0 ? '#7bb85e' : r() > 0.94 ? '#5a9a40' : pal[0] })
        continue
      }
      const fx = (x / props.n) * (g - 1)
      const fy = (y / props.n) * (g - 1)
      const ix = Math.floor(fx)
      const iy = Math.floor(fy)
      const tx = fx - ix
      const ty = fy - iy
      const v = at(ix, iy) * (1 - tx) * (1 - ty) + at(ix + 1, iy) * tx * (1 - ty) + at(ix, iy + 1) * (1 - tx) * ty + at(ix + 1, iy + 1) * tx * ty
      const jitter = (r() - 0.5) * 0.16
      let k = Math.max(0, Math.min(pal.length - 1, Math.floor((v + jitter) * pal.length)))
      if (props.dim === 'end') {
        const dx = x - props.n / 2 + 0.5
        const dy = y - props.n / 2 + 0.5
        const d = Math.sqrt(dx * dx + dy * dy) / (props.n / 2)
        k = d < 0.55 + jitter ? 3 + Math.floor(r() * 4) : r() > 0.985 ? 7 : 0
      }
      out.push({ x, y, c: pal[k] })
    }
  return out
})
</script>

<template>
  <svg :width="size" :height="size" :viewBox="`0 0 ${n} ${n}`" shape-rendering="crispEdges" class="shrink-0 rounded-[var(--r-sm)] shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ink)_10%,transparent)]">
    <rect v-for="(c, i) in cells" :key="i" :x="c.x" :y="c.y" width="1" height="1" :fill="c.c" />
  </svg>
</template>
