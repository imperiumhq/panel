<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(
  defineProps<{ values: number[]; max: number; h?: number; mode?: 'area' | 'line' | 'pulse'; color?: string; second?: number[] }>(),
  { h: 72, mode: 'area', color: 'var(--color-accent)' },
)

const id = useId()
const W = 300

function path(vals: number[], close = false) {
  const n = vals.length
  if (n < 2) return ''
  const pts = vals.map((v, i) => [(i / (n - 1)) * W, props.h - 3 - (Math.min(v, props.max) / props.max) * (props.h - 8)])
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < n; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const cx = (x0 + x1) / 2
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
  }
  return close ? `${d} L${W},${props.h} L0,${props.h} Z` : d
}

const line = computed(() => path(props.values))
const fill = computed(() => path(props.values, true))
const line2 = computed(() => (props.second ? path(props.second) : ''))
const head = computed(() => {
  const v = props.values.at(-1) ?? 0
  return { x: W, y: props.h - 3 - (Math.min(v, props.max) / props.max) * (props.h - 8) }
})
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${h}`" preserveAspectRatio="none" class="block w-full overflow-visible" :style="{ height: `${h}px` }">
    <defs>
      <linearGradient :id="`g${id}`" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" :stop-color="color" stop-opacity="0.28" />
        <stop offset="1" :stop-color="color" stop-opacity="0" />
      </linearGradient>
    </defs>
    <template v-if="mode === 'pulse'">
      <line v-for="i in 11" :key="i" :x1="(i - 1) * 30" :x2="(i - 1) * 30" y1="0" :y2="h" stroke="var(--color-line)" stroke-width="1" vector-effect="non-scaling-stroke" />
    </template>
    <path v-if="mode === 'area'" :d="fill" :fill="`url(#g${id})`" />
    <path v-if="line2" :d="line2" fill="none" stroke="var(--color-ink-3)" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="3 3" />
    <path :d="line" fill="none" :stroke="mode === 'area' ? 'var(--color-accent-deep)' : color" :stroke-width="mode === 'pulse' ? 1.5 : 1.75" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
  </svg>
  <span
    v-if="mode !== 'area'"
    class="pointer-events-none absolute right-0 size-2 -translate-y-1/2 translate-x-1/2 rounded-full bg-accent shadow-[0_0_0_3px_var(--color-accent-tint)]"
    :style="{ top: `${(head.y / h) * 100}%` }"
  />
</template>
