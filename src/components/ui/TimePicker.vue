<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Ico from '../Ico.vue'

const model = defineModel<string>({ required: true })
const props = withDefaults(defineProps<{ step?: number }>(), { step: 5 })

const open = ref(false)
const btn = ref<HTMLButtonElement>()
const pop = ref<HTMLDivElement>()
const cols = ref<HTMLDivElement[]>([])
const pos = ref({ top: 0, left: 0 })

const pad = (n: number) => String(n).padStart(2, '0')
const h = computed(() => Number(model.value.split(':')[0]) || 0)
const m = computed(() => Number(model.value.split(':')[1]) || 0)
const hours = Array.from({ length: 24 }, (_, i) => i)
const minutes = computed(() => {
  const l = Array.from({ length: 60 / props.step }, (_, i) => i * props.step)
  return l.includes(m.value) ? l : [...l, m.value].sort((a, b) => a - b)
})

function set(hh: number, mm: number) {
  model.value = `${pad(hh)}:${pad(mm)}`
}

function center(smooth = true) {
  nextTick(() =>
    cols.value.forEach((c) => {
      const el = c?.querySelector<HTMLElement>('[aria-selected="true"]')
      if (el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 2 + el.offsetHeight / 2, behavior: smooth ? 'smooth' : 'instant' })
    }),
  )
}

function show() {
  const r = btn.value!.getBoundingClientRect()
  const H = 246
  pos.value = { top: window.innerHeight - r.bottom > H + 12 ? r.bottom + 6 : r.top - H - 6, left: r.left }
  open.value = true
  center(false)
}

function close(refocus = true) {
  open.value = false
  if (refocus) btn.value?.focus()
}

function key(e: KeyboardEvent) {
  if (!open.value) return
  if (e.key === 'Escape' || e.key === 'Enter') {
    e.preventDefault()
    close()
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault()
    const d = e.key === 'ArrowUp' ? -1 : 1
    if (e.shiftKey) set(h.value, (m.value + d * props.step + 60) % 60)
    else set((h.value + d + 24) % 24, m.value)
    center()
  }
}

function outside(e: MouseEvent) {
  const t = e.target as Node
  if (!btn.value?.contains(t) && !pop.value?.contains(t)) close(false)
}

watch(open, (o) => {
  if (o) {
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', key)
  } else {
    document.removeEventListener('mousedown', outside)
    document.removeEventListener('keydown', key)
  }
})
onBeforeUnmount(() => (open.value = false))
</script>

<template>
  <button
    ref="btn"
    type="button"
    class="field num flex items-center gap-2 pr-2.5"
    :class="open && '!bg-ground !shadow-[0_0_0_1px_var(--color-accent),0_0_0_4px_var(--color-accent-tint)]'"
    @click="open ? close() : show()"
  >
    <Ico name="clock" class="text-[14px] text-ink-3" />
    <span class="font-medium">{{ model }}</span>
  </button>

  <Teleport to="body">
    <Transition name="tp">
      <div v-if="open" ref="pop" class="menu fixed z-[95] w-[168px] text-[13px] text-ink" :style="{ top: `${pos.top}px`, left: `${pos.left}px` }">
        <div class="grid grid-cols-2 border-b border-line text-[11.5px] text-ink-3">
          <span class="px-3 py-1.5">Hour</span>
          <span class="border-l border-line px-3 py-1.5">Minute</span>
        </div>
        <div class="grid grid-cols-2">
          <div :ref="(el) => (cols[0] = el as HTMLDivElement)" class="scroll-thin h-[208px] overflow-y-auto p-1">
            <button
              v-for="x in hours"
              :key="x"
              type="button"
              :aria-selected="x === h"
              class="num flex h-8 w-full items-center justify-center rounded-[7px] transition-[background-color,color,box-shadow]"
              :class="x === h ? 'bg-ink font-medium text-ground' : 'text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] hover:text-ink'"
              @click="(set(x, m), center())"
            >
              {{ pad(x) }}
            </button>
          </div>
          <div :ref="(el) => (cols[1] = el as HTMLDivElement)" class="scroll-thin h-[208px] overflow-y-auto border-l border-line p-1">
            <button
              v-for="x in minutes"
              :key="x"
              type="button"
              :aria-selected="x === m"
              class="num flex h-8 w-full items-center justify-center rounded-[7px] transition-[background-color,color,box-shadow]"
              :class="x === m ? 'bg-ink font-medium text-ground' : 'text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] hover:text-ink'"
              @click="(set(h, x), close())"
            >
              {{ pad(x) }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.tp-enter-active {
  transition:
    opacity 150ms var(--ease-out-soft),
    scale 150ms var(--ease-out-soft);
}
.tp-leave-active {
  transition:
    opacity 120ms var(--ease-out-soft),
    scale 120ms var(--ease-out-soft);
}
.tp-enter-from,
.tp-leave-to {
  opacity: 0;
  scale: 0.97;
}
.tp-enter-active,
.tp-leave-active {
  transform-origin: top left;
}
</style>
