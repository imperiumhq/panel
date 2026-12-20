<script setup lang="ts">
import { computed } from 'vue'
const props = withDefaults(defineProps<{ values: number[]; max?: number; h?: number; tone?: string }>(), { max: 100, h: 40, tone: 'bg-accent' })
const shown = computed(() => props.values.slice(-40))
</script>

<template>
  <div class="flex items-end gap-[2px]" :style="{ height: `${h}px` }">
    <i v-for="(v, i) in shown" :key="i" class="flex-1 rounded-[1.5px] transition-[height] duration-500 ease-[var(--ease-out-soft)]" :class="[tone, i === shown.length - 1 ? 'opacity-100' : 'opacity-[0.55]']" :style="{ height: `${Math.max(4, (v / max) * 100)}%` }" />
  </div>
</template>
