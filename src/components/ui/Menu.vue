<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico, { type IconRole } from '../Ico.vue'

export type MenuItem = { label: string; icon?: IconRole; kbd?: string; danger?: boolean; sep?: boolean; run?: () => void }

const props = withDefaults(defineProps<{ items: MenuItem[]; align?: 'left' | 'right'; width?: number; up?: boolean }>(), { align: 'right', width: 208 })
const shown = computed(() => props.items.filter((it, i, all) => !it.sep || (all.slice(0, i).some((x) => !x.sep) && !!all[i + 1] && !all[i + 1]!.sep)))
const open = ref(false)
const root = ref<HTMLElement>()
const list = ref<HTMLElement>()
let from: HTMLElement | null = null

function onDoc(e: MouseEvent) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
const choices = () => [...(list.value?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])]
function onKey(e: KeyboardEvent) {
  if (!open.value) return
  if (e.key === 'Escape') {
    open.value = false
    from?.focus()
    return
  }
  const step = { ArrowDown: 1, ArrowUp: -1, Home: -1e6, End: 1e6 }[e.key]
  if (step === undefined) return
  const all = choices()
  const at = all.indexOf(document.activeElement as HTMLElement)
  const next = at < 0 ? (step > 0 ? 0 : all.length - 1) : Math.abs(step) > 1 ? (step > 0 ? all.length - 1 : 0) : (at + step + all.length) % all.length
  e.preventDefault()
  all[next]?.focus()
}
watch(open, (on) => {
  if (!on) return
  from = root.value?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
  if (from?.matches(':focus-visible')) nextTick(() => choices()[0]?.focus())
})
onMounted(() => {
  document.addEventListener('mousedown', onDoc)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDoc)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div v-if="shown.length" ref="root" class="relative">
    <slot :open="open" :toggle="() => (open = !open)">
      <button class="icon-btn" aria-haspopup="menu" aria-label="More" :aria-expanded="open" :class="open && '!bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] !text-ink'" title="More" @click.stop="open = !open">
        <Ico name="more" class="text-[16px]" />
      </button>
    </slot>
    <Transition name="menu">
      <div
        v-if="open"
        ref="list"
        role="menu"
        class="menu absolute z-50 p-1"
        :class="[up ? 'bottom-full mb-1.5' : 'top-full mt-1.5', align === 'right' ? 'right-0' : 'left-0', { right: up ? 'origin-bottom-right' : 'origin-top-right', left: up ? 'origin-bottom-left' : 'origin-top-left' }[align]]"
        :style="{ width: `${width}px` }"
        @click.stop
      >
        <template v-for="(it, i) in shown" :key="i">
          <div v-if="it.sep" class="mx-2 my-1 h-px bg-line" />
          <button
            v-else
            role="menuitem"
            class="flex h-8 w-full items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] transition-colors"
            :class="it.danger ? 'text-bad hover:bg-[color-mix(in_srgb,var(--color-bad)_9%,transparent)]' : 'text-ink hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]'"
            @click="((open = false), it.run?.())"
          >
            <Ico v-if="it.icon" :name="it.icon" class="text-[15px]" :class="it.danger ? '' : 'text-ink-3'" />
            <span class="flex-1">{{ it.label }}</span>
            <span v-if="it.kbd" class="font-mono text-[11px] text-ink-3">{{ it.kbd }}</span>
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.menu-enter-active,
.menu-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    filter 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  filter: blur(2px);
  transform: translateY(-4px) scale(0.97);
}
</style>
