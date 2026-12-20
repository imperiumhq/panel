<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ value: number; max: number; peak?: number; ticks?: number }>(), { ticks: 48 })

const lit = computed(() => Math.round((Math.min(props.value, props.max) / props.max) * props.ticks))
const peakAt = computed(() => (props.peak ? Math.min(props.ticks - 1, Math.round((props.peak / props.max) * props.ticks) - 1) : -1))
</script>

<template>
  <div class="flex h-5 items-end gap-[2px]">
    <span
      v-for="i in ticks"
      :key="i"
      class="flex-1 rounded-[1.5px] transition-[background-color,height] duration-300"
      :class="i - 1 === peakAt ? 'h-5 bg-ink' : i <= lit ? 'h-3.5 bg-accent' : 'h-3.5 well-fill'"
    />
  </div>
</template>
