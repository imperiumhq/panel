<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import { palette, paletteText } from '../../lib/app/ui'
import { CORE, palette as registry, type PaletteItem } from '../../lib/plugins/registry'
import '../../lib/plugins/core'
import { root } from '../../lib/app/route'
import { find, grouped } from '../../lib/admin/find'

type Item = PaletteItem

const q = paletteText
const active = ref(0)
const input = ref<HTMLInputElement>()
const list = ref<HTMLElement>()

const admin = computed(() => root.value === 'admin')
const everywhere = ['go', 'actions']
const entries = computed(() => registry.list((e) => (admin.value ? e.area === 'admin' || e.owner !== CORE || everywhere.includes(e.id) : e.area !== 'admin')))
const typing = computed(() => !!q.value.trim())
const all = computed<Item[]>(() => (palette.value ? entries.value.filter((e) => typing.value || !e.typed).flatMap((e) => e.items()) : []))

const shown = computed(() => grouped(find(all.value, q.value, typing.value ? 60 : 200)))
const groups = computed(() => {
  const out: { name: string; items: { it: Item; i: number }[] }[] = []
  shown.value.forEach((it, i) => {
    const g = out.find((x) => x.name === it.group)
    if (g) g.items.push({ it, i })
    else out.push({ name: it.group, items: [{ it, i }] })
  })
  return out
})

watch(q, () => (active.value = 0))
watch(palette, (o) => {
  if (o) {
    q.value = ''
    active.value = 0
    nextTick(() => input.value?.focus())
  }
})

function run(it?: Item) {
  if (!it) return
  palette.value = false
  it.run()
}

function key(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') active.value = Math.min(shown.value.length - 1, active.value + 1)
  else if (e.key === 'ArrowUp') active.value = Math.max(0, active.value - 1)
  else if (e.key === 'Enter') return run(shown.value[active.value])
  else if (e.key === 'Escape') return (palette.value = false)
  else return
  e.preventDefault()
  nextTick(() => list.value?.querySelector(`[data-i="${active.value}"]`)?.scrollIntoView({ block: 'nearest' }))
}
</script>

<template>
  <Teleport to="body">
    <Transition name="pal">
      <div v-if="palette" class="fixed inset-0 z-[90] grid place-items-start justify-center bg-[rgb(23_23_23/0.28)] px-3 pt-[12vh] backdrop-blur-[3px]" @mousedown.self="palette = false">
        <div class="pal-card w-full max-w-[560px] overflow-hidden rounded-[16px] bg-ground text-ink shadow-[0_0_0_1px_rgb(23_23_23/0.08),0_24px_64px_-16px_rgb(23_23_23/0.35),0_4px_12px_-4px_rgb(23_23_23/0.12)]" @keydown="key">
          <label class="flex h-[52px] items-center gap-3 border-b border-line px-4">
            <Ico name="search" class="text-[17px] text-ink-3" />
            <input ref="input" v-model="q" :placeholder="admin ? 'Find a page, server, person or node' : 'Jump to a server or page'" class="h-full min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-ink-3" />
            <span class="kbd">esc</span>
          </label>
          <div ref="list" class="scroll-thin max-h-[min(420px,60vh)] overflow-y-auto p-1.5">
            <p v-if="!shown.length" class="px-3 py-8 text-center text-[13px] text-ink-3">Nothing matches “{{ q }}”</p>
            <template v-for="g in groups" :key="g.name">
              <div class="px-2.5 pb-1 pt-2.5 text-[11.5px] font-medium text-ink-3">{{ g.name }}</div>
              <button
                v-for="{ it, i } in g.items"
                :key="it.id"
                :data-i="i"
                class="flex h-10 w-full items-center gap-3 rounded-[9px] px-2.5 text-left text-[13.5px] transition-colors"
                :class="i === active ? 'bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]' : ''"
                @mousemove="active = i"
                @click="run(it)"
              >
                <ServerIcon v-if="it.game" :game="it.game" :loader="it.loader" :src="it.src" :size="18" />
                <Ico v-else-if="it.icon" :name="it.icon" class="text-[16px] text-ink-3" />
                <span class="truncate">{{ it.label }}</span>
                <span v-if="it.dot" class="size-1.5 shrink-0 rounded-full" :class="it.dot" />
                <span v-if="it.hint" class="ml-auto truncate pl-3 text-[12.5px] text-ink-3" :class="it.game && !it.plain && 'font-mono text-[12px]'">{{ it.hint }}</span>
                <Ico name="arrowright" class="shrink-0 text-[14px] text-ink-3 transition-opacity duration-100" :class="[!it.hint && 'ml-auto', i === active ? 'opacity-100' : 'opacity-0']" />
              </button>
            </template>
          </div>
          <footer class="foot flex items-center gap-4 px-4 py-2.5 text-[12px] text-ink-3">
            <span class="flex items-center gap-1.5"><span class="kbd">↑</span><span class="kbd">↓</span>Move</span>
            <span class="flex items-center gap-1.5"><span class="kbd">↵</span>Open</span>
            <span class="ml-auto flex items-center gap-1.5"><span class="kbd">⌘</span><span class="kbd">K</span>Toggle</span>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.pal-enter-active,
.pal-leave-active {
  transition: opacity 0.2s var(--ease-out-soft);
}
.pal-enter-active .pal-card,
.pal-leave-active .pal-card {
  transition:
    transform 0.32s var(--ease-spring),
    filter 0.2s var(--ease-out-soft);
}
.pal-enter-from,
.pal-leave-to {
  opacity: 0;
}
.pal-enter-from .pal-card,
.pal-leave-to .pal-card {
  transform: translateY(8px) scale(0.97);
  filter: blur(3px);
}
</style>
