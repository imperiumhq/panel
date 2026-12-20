<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { RenderContext } from '../../lib/plugins/sdk/protocol'
import type { Off } from '../../lib/plugins/sdk/types'

const props = defineProps<{ render: (el: HTMLElement, ctx: RenderContext) => void | Off | Promise<void | Off>; ctx: RenderContext }>()
const emit = defineEmits<{ fail: [string] }>()
const el = ref<HTMLElement>()
let off: Off | void
let gone = false

onMounted(async () => {
  try {
    const r = await Promise.race([Promise.resolve(props.render(el.value!, props.ctx)), new Promise<never>((_, no) => setTimeout(() => no(new Error('It did not draw in time.')), 8000))])
    if (gone && typeof r === 'function') r()
    else off = r
  } catch (e) {
    emit('fail', e instanceof Error ? e.message : String(e))
  }
})

onBeforeUnmount(() => {
  gone = true
  try {
    if (typeof off === 'function') off()
  } catch {}
})
</script>

<template>
  <div ref="el" class="min-w-0" />
</template>
