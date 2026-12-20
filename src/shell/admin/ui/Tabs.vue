<script setup lang="ts" generic="T extends string">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ options: { id: T; label: string; count?: number; dot?: string }[] }>()
const model = defineModel<T>({ required: true })
const track = ref<HTMLElement>()
const mark = ref({ x: 0, w: 0 })
const ready = ref(false)
let ro: ResizeObserver | undefined

function measure() {
  const el = track.value?.querySelector<HTMLElement>(`[data-id="${model.value}"]`)
  if (!el) return
  mark.value = { x: el.offsetLeft, w: el.offsetWidth }
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

watch(model, () => nextTick(measure))
watch(() => props.options.map((o) => o.id + o.label + (o.count ?? '')).join(), () => nextTick(measure))
onMounted(() => {
  measure()
  document.fonts?.ready.then(measure)
  ro = new ResizeObserver(measure)
  if (track.value) ro.observe(track.value)
  requestAnimationFrame(() => (ready.value = true))
})
onBeforeUnmount(() => ro?.disconnect())
</script>

<template>
  <div class="scroll-thin relative -mx-4 -my-1 overflow-x-auto px-4 py-1 sm:-mx-1 sm:px-1">
    <div ref="track" class="relative flex w-max min-w-full gap-5 border-b border-line" role="tablist">
      <button
        v-for="o in options"
        :key="o.id"
        :data-id="o.id"
        role="tab"
        :aria-selected="model === o.id"
        class="num relative flex h-10 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium transition-colors"
        :class="model === o.id ? 'text-ink' : 'text-ink-3 hover:text-ink-2'"
        @click="model = o.id"
      >
        <StateIcon v-if="o.dot" :tone="o.dot" />
        {{ o.label }}
        <span v-if="o.count !== undefined" class="text-[12px] font-normal text-ink-3">{{ o.count }}</span>
      </button>
      <span class="absolute -bottom-px left-0 h-[2px] rounded-full bg-ink" :class="ready && 'transition-[translate,width] duration-[380ms] ease-[var(--ease-spring)]'" :style="{ width: `${mark.w}px`, translate: `${mark.x}px 0` }" />
    </div>
  </div>
</template>
