<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ value: number; max: number; size?: number; stroke?: number; label?: string }>(), { size: 76, stroke: 7 })

const r = computed(() => (props.size - props.stroke) / 2)
const c = computed(() => 2 * Math.PI * r.value)
const k = computed(() => Math.min(1, props.value / props.max))
</script>

<template>
  <div class="relative shrink-0" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :viewBox="`0 0 ${size} ${size}`" class="-rotate-90">
      <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" stroke="var(--color-well)" :stroke-width="stroke" />
      <circle
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        fill="none"
        stroke="var(--color-accent)"
        :stroke-width="stroke"
        stroke-linecap="round"
        :stroke-dasharray="`${c * k} ${c}`"
        class="transition-[stroke-dasharray] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
      />
    </svg>
    <span class="num absolute inset-0 grid place-items-center text-[13px] font-semibold tracking-tight">{{ label ?? `${Math.round(k * 100)}%` }}</span>
  </div>
</template>
