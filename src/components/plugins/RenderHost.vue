<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { RenderContext } from '../../lib/plugins/sdk/protocol'
import type { Off } from '../../lib/plugins/sdk/types'
import { tokenVar } from '../../lib/plugins/tokens'
import { isDark } from '../../lib/tweaks'

const props = defineProps<{ render: (el: HTMLElement, ctx: RenderContext) => void | Off | Promise<void | Off>; ctx: RenderContext; widget?: boolean }>()
const emit = defineEmits<{ fail: [string]; hidden: [boolean] }>()
const el = ref<HTMLElement>()
let off: Off | void

const kit = {
  ...Object.fromEntries(Object.entries(tokenVar).map(([k, v]) => [`--imp-${k}`, `var(${v})`])),
  '--imp-r-ctl': 'var(--r-ctl, 7px)',
  '--imp-r-card': 'var(--r-card, 14px)',
  '--imp-r-inner': 'var(--r-inner, 10px)',
  '--imp-r-sm': 'var(--r-sm, 5px)',
  '--imp-font': 'var(--font-sans, system-ui, sans-serif)',
  '--imp-mono': 'var(--font-mono, ui-monospace, monospace)',
}
const mode = computed(() => (isDark() ? 'dark' : 'light'))
let gone = false
let watcher: ResizeObserver | null = null
let empty = false

function watchSize() {
  if (!props.widget || !el.value || typeof ResizeObserver === 'undefined') return
  watcher = new ResizeObserver(() => {
    const now = !!el.value && el.value.getBoundingClientRect().height === 0
    if (now !== empty) emit('hidden', (empty = now))
  })
  watcher.observe(el.value)
}

onMounted(async () => {
  try {
    const r = await Promise.race([Promise.resolve(props.render(el.value!, props.ctx)), new Promise<never>((_, no) => setTimeout(() => no(new Error('It did not draw in time.')), 8000))])
    if (gone && typeof r === 'function') r()
    else {
      off = r
      if (!gone) watchSize()
    }
  } catch (e) {
    emit('fail', e instanceof Error ? e.message : String(e))
  }
})

onBeforeUnmount(() => {
  gone = true
  watcher?.disconnect()
  try {
    if (typeof off === 'function') off()
  } catch {}
})
</script>

<template>
  <div ref="el" class="imp-kit min-w-0" :data-mode="mode" :style="kit" />
</template>
