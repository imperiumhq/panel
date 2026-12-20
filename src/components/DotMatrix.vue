<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ values: number[]; max: number; cols?: number; rows?: number; danger?: number }>(), {
  cols: 36,
  rows: 9,
  danger: 0.85,
})

const cell = 7
const gap = 3
const w = computed(() => props.cols * (cell + gap) - gap)
const h = computed(() => props.rows * (cell + gap) - gap)

const columns = computed(() => {
  const vals = props.values.slice(-props.cols)
  const pad = props.cols - vals.length
  return Array.from({ length: props.cols }, (_, c) => {
    const v = c < pad ? 0 : vals[c - pad]
    const lit = Math.round((Math.min(v, props.max) / props.max) * props.rows)
    const age = (props.cols - 1 - c) / props.cols
    return { lit, age, last: c === props.cols - 1, hot: v / props.max >= props.danger }
  })
})

function fill(col: { lit: number; age: number; last: boolean; hot: boolean }, r: number) {
  const fromBottom = props.rows - 1 - r
  if (fromBottom >= col.lit) return { color: 'var(--color-well)', opacity: 1 }
  const top = fromBottom === col.lit - 1
  const color = col.hot ? 'var(--color-warn)' : col.last || top ? 'var(--color-accent)' : 'var(--color-accent)'
  const opacity = col.last ? 1 : top ? 1 - col.age * 0.55 : 0.28 + (1 - col.age) * 0.34
  return { color, opacity }
}
</script>

<template>
  <svg :viewBox="`0 0 ${w} ${h}`" class="block h-auto w-full" role="img" aria-label="CPU history">
    <g v-for="(col, c) in columns" :key="c">
      <rect
        v-for="r in rows"
        :key="r"
        :x="c * (cell + gap)"
        :y="(r - 1) * (cell + gap)"
        :width="cell"
        :height="cell"
        rx="2"
        :fill="fill(col, r - 1).color"
        :opacity="fill(col, r - 1).opacity"
        class="transition-[fill,opacity] duration-300"
      />
    </g>
  </svg>
</template>
