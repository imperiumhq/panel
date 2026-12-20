<script setup lang="ts">
import { computed } from 'vue'
import type { ThemeInfo } from '../../lib/plugins/sdk/protocol'

const props = defineProps<{ theme: ThemeInfo | null }>()

const base: Record<'light' | 'dark', Record<'accent' | 'bg' | 'surface' | 'ink' | 'line', string>> = {
  light: { accent: '#2563ff', bg: '#fbfbfa', surface: '#ffffff', ink: '#171717', line: '#e7e7e4' },
  dark: { accent: '#2563ff', bg: '#0f0f0e', surface: '#161615', ink: '#ededeb', line: '#262624' },
}
const ok = (v?: string) => (v && /^(#[0-9a-f]{3,8}|(rgb|hsl|oklch)a?\([^;{}<>]*\))$/i.test(v) ? v : undefined)
const side = (m: 'light' | 'dark') => {
  const t = props.theme?.theme.tokens[m]
  const b = base[m]
  return { accent: ok(t?.accent) ?? b.accent, bg: ok(t?.bg) ?? b.bg, surface: ok(t?.surface) ?? b.surface, ink: ok(t?.ink) ?? b.ink, line: ok(t?.line) ?? b.line }
}
const halves = computed(() => [side('light'), side('dark')])
</script>

<template>
  <span class="flex h-8 w-14 shrink-0 overflow-hidden rounded-[var(--r-sm)] shadow-[0_0_0_1px_var(--color-line)]" aria-hidden="true">
    <span v-for="(h, i) in halves" :key="i" class="relative flex-1" :style="{ background: h.bg }">
      <span class="absolute inset-x-1 top-1.5 bottom-0 rounded-t-[3px]" :style="{ background: h.surface, boxShadow: `0 0 0 1px ${h.line}` }">
        <span class="absolute left-1 top-1 h-[3px] w-3 rounded-full" :style="{ background: h.ink }" />
        <span class="absolute left-1 top-[9px] h-[3px] w-2 rounded-full" :style="{ background: h.accent }" />
      </span>
    </span>
  </span>
</template>
