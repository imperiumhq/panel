<script setup lang="ts" generic="T extends string | number">
import { computed, nextTick, ref, watch } from 'vue'
import { useGlide } from '../../lib/glide'

const props = withDefaults(defineProps<{ options: { id: T; label: string; count?: number }[]; size?: 'sm' | 'md' }>(), { size: 'sm' })
const model = defineModel<T>({ required: true })

const track = ref<HTMLDivElement>()
const at = computed(() => props.options.findIndex((o) => o.id === model.value))
const g = useGlide(track, '[data-glide]', at)

watch(
  at,
  (i) => {
    const el = track.value
    if (!el || el.scrollWidth <= el.clientWidth) return
    const b = el.querySelectorAll<HTMLElement>('[data-glide]')[i]
    if (b) el.scrollTo({ left: b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2 })
  },
  { flush: 'post' },
)
watch(() => props.options.map((o) => `${o.id}${o.label}${o.count}`).join(), () => nextTick(g.measure))
</script>

<template>
  <div ref="track" class="relative flex w-max max-w-full overflow-x-auto [scrollbar-width:none] rounded-[calc(var(--r-ctl)+1px)] p-0.5 well-fill" :class="g.cls.value" role="tablist" @pointerleave="g.leave">
    <span class="glide-shade rounded-[calc(var(--r-ctl)-1px)]" :style="g.shade.value" />
    <span
      class="glide-pill rounded-[calc(var(--r-ctl)-1px)] bg-ground shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ink)_9%,transparent),0_1px_2px_color-mix(in_srgb,var(--color-ink)_14%,transparent)]"
      :style="at < 0 ? { opacity: 0 } : g.pill.value"
    />
    <button
      v-for="(o, i) in options"
      :key="o.id"
      data-glide
      :data-id="o.id"
      role="tab"
      :aria-selected="model === o.id"
      class="glide-item num flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[calc(var(--r-ctl)-1px)] font-medium tracking-[-0.01em] transition-colors duration-150"
      :class="[size === 'sm' ? 'h-6 px-2.5 text-[12px]' : 'h-7 px-3 text-[12.5px]', model === o.id ? 'text-ink' : 'text-ink-2 hover:text-ink']"
      @pointerenter="g.over($event, i)"
      @pointerdown="g.down(i)"
      @click="model = o.id"
    >
      {{ o.label }}
      <span v-if="o.count !== undefined" class="text-ink-3">{{ o.count }}</span>
    </button>
  </div>
</template>
