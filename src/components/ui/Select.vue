<script setup lang="ts" generic="T extends string | number">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Ico, { type IconRole } from '../Ico.vue'

export type SelectOption<V> = { value: V; label: string; hint?: string; group?: string; icon?: IconRole; dot?: string }

const props = withDefaults(defineProps<{ options: SelectOption<T>[]; placeholder?: string; searchable?: boolean; mono?: boolean; menuWidth?: number; align?: 'left' | 'right' }>(), {
  placeholder: 'Choose',
  searchable: undefined,
  align: 'left',
})
const model = defineModel<T>()
defineOptions({ inheritAttrs: false })

const open = ref(false)
const query = ref('')
const active = ref(0)
const btn = ref<HTMLButtonElement>()
const list = ref<HTMLDivElement>()
const search = ref<HTMLInputElement>()
const pos = ref({ top: 0, left: 0, width: 0, up: false })

const canSearch = computed(() => props.searchable ?? props.options.length > 8)
const current = computed(() => props.options.find((o) => o.value === model.value))
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? props.options.filter((o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q)) : props.options
})
const groups = computed(() => {
  const out: { name?: string; items: { o: SelectOption<T>; i: number }[] }[] = []
  filtered.value.forEach((o, i) => {
    const last = out.at(-1)
    if (last && last.name === o.group) last.items.push({ o, i })
    else out.push({ name: o.group, items: [{ o, i }] })
  })
  return out
})

function place() {
  const r = btn.value!.getBoundingClientRect()
  const w = Math.max(r.width, props.menuWidth ?? 0, 180)
  const room = window.innerHeight - r.bottom
  pos.value = { top: r.bottom + 6, left: props.align === 'right' ? r.right - w : r.left, width: w, up: room < 300 && r.top > room }
  if (pos.value.up) pos.value.top = r.top - 6
}

function show() {
  place()
  open.value = true
  query.value = ''
  active.value = Math.max(0, filtered.value.findIndex((o) => o.value === model.value))
  nextTick(() => {
    if (canSearch.value) search.value?.focus()
    scrollActive()
  })
}

function hide(refocus = true) {
  open.value = false
  if (refocus) btn.value?.focus()
}

function choose(o: SelectOption<T>) {
  model.value = o.value
  hide()
}

function scrollActive() {
  nextTick(() => list.value?.querySelector<HTMLElement>(`[data-i="${active.value}"]`)?.scrollIntoView({ block: 'nearest' }))
}

function key(e: KeyboardEvent) {
  if (!open.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      show()
    }
    return
  }
  if (e.key === 'ArrowDown') active.value = Math.min(filtered.value.length - 1, active.value + 1)
  else if (e.key === 'ArrowUp') active.value = Math.max(0, active.value - 1)
  else if (e.key === 'Home') active.value = 0
  else if (e.key === 'End') active.value = filtered.value.length - 1
  else if (e.key === 'Enter') {
    const o = filtered.value[active.value]
    if (o) choose(o)
  } else if (e.key === 'Escape') {
    e.stopPropagation()
    return hide()
  } else if (e.key === 'Tab') return hide(false)
  else return
  e.preventDefault()
  scrollActive()
}

watch(query, () => (active.value = 0))

function outside(e: MouseEvent) {
  const t = e.target as Node
  if (!btn.value?.contains(t) && !list.value?.parentElement?.contains(t)) hide(false)
}
watch(open, (o) => {
  if (o) {
    document.addEventListener('mousedown', outside)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
  } else {
    document.removeEventListener('mousedown', outside)
    window.removeEventListener('scroll', place, true)
    window.removeEventListener('resize', place)
  }
})
onBeforeUnmount(() => (open.value = false))
</script>

<template>
  <button
    ref="btn"
    v-bind="$attrs"
    type="button"
    class="field flex items-center gap-2 pr-2 text-left"
    :class="[open && '!bg-ground !shadow-[0_0_0_1px_var(--color-accent),0_0_0_4px_var(--color-accent-tint)]', mono && 'num']"
    :aria-expanded="open"
    aria-haspopup="listbox"
    @click="open ? hide() : show()"
    @keydown="key"
  >
    <span v-if="current?.dot" class="size-2 shrink-0 rounded-[2px]" :style="{ background: current.dot }" />
    <Ico v-if="current?.icon" :name="current.icon" class="shrink-0 text-[14px] text-ink-3" />
    <span class="min-w-0 flex-1 truncate" :class="!current && 'text-ink-3'">{{ current?.label ?? placeholder }}</span>
    <Ico name="down" class="shrink-0 text-[13px] text-ink-3 transition-transform duration-[250ms] ease-[var(--ease-out-soft)]" :class="open && 'rotate-180'" />
  </button>

  <Teleport to="body">
    <Transition name="sel">
      <div
        v-if="open"
        class="menu fixed z-[95] overflow-hidden text-[13px] text-ink"
        :class="pos.up ? 'origin-bottom -translate-y-full' : 'origin-top'"
        :style="{ top: `${pos.top}px`, left: `${pos.left}px`, width: `${pos.width}px` }"
        @keydown="key"
      >
        <label v-if="canSearch" class="flex items-center gap-2 border-b border-line px-2.5 text-ink-3">
          <Ico name="search" class="text-[13px]" />
          <input ref="search" v-model="query" placeholder="Search" class="h-9 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3" />
        </label>
        <div ref="list" role="listbox" class="scroll-thin max-h-[264px] overflow-y-auto p-1">
          <div v-if="!filtered.length" class="px-2.5 py-3 text-center text-ink-3">Nothing matches</div>
          <template v-for="(g, gi) in groups" :key="gi">
            <div v-if="g.name" class="px-2 pb-1 pt-2 text-[11.5px] font-medium text-ink-3">{{ g.name }}</div>
            <button
              v-for="{ o, i } in g.items"
              :key="String(o.value)"
              type="button"
              role="option"
              :data-i="i"
              :aria-selected="o.value === model"
              class="flex min-h-8 w-full items-center gap-2.5 rounded-[7px] px-2 py-1 text-left transition-colors"
              :class="[i === active ? 'bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]' : '', mono && 'num']"
              @mousemove="active = i"
              @click="choose(o)"
            >
              <span v-if="o.dot" class="size-2 shrink-0 rounded-[2px]" :style="{ background: o.dot }" />
              <Ico v-if="o.icon" :name="o.icon" class="shrink-0 text-[15px] text-ink-3" />
              <span class="min-w-0 flex-1">
                <span class="block truncate">{{ o.label }}</span>
                <span v-if="o.hint" class="block truncate text-[11.5px] leading-[15px] text-ink-3">{{ o.hint }}</span>
              </span>
              <Ico v-if="o.value === model" name="check" class="shrink-0 text-[14px] text-accent" />
            </button>
          </template>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sel-enter-active {
  transition:
    opacity 150ms var(--ease-out-soft),
    scale 150ms var(--ease-out-soft);
}
.sel-leave-active {
  transition:
    opacity 120ms var(--ease-out-soft),
    scale 120ms var(--ease-out-soft);
}
.sel-enter-from,
.sel-leave-to {
  opacity: 0;
  scale: 0.97;
}
</style>
