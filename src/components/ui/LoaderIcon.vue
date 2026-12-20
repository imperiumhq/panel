<script setup lang="ts">
import { computed } from 'vue'
import { loaderIcons } from '../../lib/loader-icons'

const props = withDefaults(defineProps<{ name: string; size?: number; tile?: boolean }>(), { size: 36, tile: true })

const colors: Record<string, string> = {
  paper: '#2f6fe0',
  purpur: '#9a4fd6',
  folia: '#3f9b4c',
  fabric: '#a58a63',
  neoforge: '#d9792b',
  forge: 'var(--color-ink-2)',
  velocity: '#1d8cf0',
  quilt: '#8b5cf6',
  spigot: '#e0942a',
  bukkit: '#d9534f',
  bungeecord: '#d9a521',
  waterfall: '#1f8ad6',
}

const svg = computed(() => loaderIcons[props.name])
const color = computed(() => colors[props.name] ?? 'var(--color-ink-2)')
</script>

<template>
  <span
    v-if="svg"
    class="loader grid shrink-0 place-items-center"
    :class="tile && 'rounded-[calc(var(--r-inner)+2px)]'"
    :style="{
      width: `${size}px`,
      height: `${size}px`,
      color,
      background: tile ? `color-mix(in srgb, ${color} 10%, var(--color-ground))` : undefined,
      boxShadow: tile ? `inset 0 0 0 1px color-mix(in srgb, ${color} 18%, transparent)` : undefined,
      '--s': `${tile ? size * 0.58 : size}px`,
    }"
    v-html="svg"
  />
  <span v-else class="grid shrink-0 grid-cols-4 overflow-hidden rounded-[calc(var(--r-inner)+2px)]" :style="{ width: `${size}px`, height: `${size}px` }">
    <i v-for="i in 16" :key="i" :class="i <= 4 ? ['bg-[#5d9a3b]', 'bg-[#6fb046]', 'bg-[#4f8a32]', 'bg-[#67a83f]'][i % 4] : ['bg-[#866043]', 'bg-[#6e4c33]', 'bg-[#966c4a]', 'bg-[#7a5539]'][i % 4]" />
  </span>
</template>

<style scoped>
.loader :deep(svg) {
  width: var(--s);
  height: var(--s);
}
</style>
