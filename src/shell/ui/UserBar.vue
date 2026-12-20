<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import type { MenuItem } from '../../components/ui/Menu.vue'

const props = defineProps<{ initials: string; name: string; sub: string; items: MenuItem[]; compact?: boolean }>()
const open = ref(false)
const root = ref<HTMLElement>()

function onDoc(e: MouseEvent) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}
function pick(it: MenuItem) {
  open.value = false
  it.run?.()
}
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
  <div ref="root" class="relative" :class="open && 'z-40'">
    <button
      class="flex w-full items-center gap-2.5 rounded-[var(--r-ctl)] p-1.5 text-left transition-opacity duration-150 hover:bg-[var(--side-hover)]"
      :class="[props.compact && 'justify-center', open && 'opacity-0']"
      :aria-expanded="open"
      aria-label="Account"
      @click.stop="open = !open"
    >
      <span class="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ground">{{ initials }}</span>
      <template v-if="!props.compact">
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[13px] font-medium">{{ name }}</span>
          <span class="block truncate text-[11.5px] text-ink-3">{{ sub }}</span>
        </span>
        <Ico name="updown" class="text-[14px] text-ink-3" />
      </template>
    </button>

    <Transition name="ub">
      <div v-if="open" class="ub absolute bottom-0 left-0 flex flex-col" :class="props.compact ? 'is-compact w-[232px]' : 'right-0'" @click.stop>
        <div class="p-1">
          <template v-for="(it, i) in items" :key="i">
            <div v-if="it.sep" class="ub-item mx-2 my-1 h-px bg-line" :style="{ '--i': items.length - i }" />
            <button
              v-else
              class="ub-item flex h-8 w-full items-center gap-2.5 rounded-[calc(var(--r-ctl)-2px)] px-2 text-left text-[13px] transition-colors"
              :class="it.danger ? 'text-bad hover:bg-[color-mix(in_srgb,var(--color-bad)_9%,transparent)]' : 'text-ink hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]'"
              :style="{ '--i': items.length - i }"
              @click="pick(it)"
            >
              <Ico v-if="it.icon" :name="it.icon" class="text-[15px]" :class="it.danger ? '' : 'text-ink-3'" />
              <span class="flex-1">{{ it.label }}</span>
              <span v-if="it.kbd" class="font-mono text-[11px] text-ink-3">{{ it.kbd }}</span>
            </button>
          </template>
        </div>
        <button class="flex w-full items-center gap-2.5 border-t border-line p-1.5 text-left" @click="open = false">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ground">{{ initials }}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13px] font-medium">{{ name }}</span>
            <span class="block truncate text-[11.5px] text-ink-3">{{ sub }}</span>
          </span>
          <Ico name="updown" class="text-[14px] text-ink-3" />
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ub {
  overflow: hidden;
  border-radius: var(--r-card);
  background: var(--color-surface);
  box-shadow:
    0 0 0 1px var(--color-line),
    0 12px 32px -8px rgb(0 0 0 / 0.22),
    0 2px 6px rgb(0 0 0 / 0.06);
  clip-path: inset(0 0 0 0 round var(--r-card));
}
.ub-enter-active {
  transition:
    clip-path 0.42s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.3s ease;
}
.ub-leave-active {
  transition:
    clip-path 0.26s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.26s ease;
}
.ub-enter-from,
.ub-leave-to {
  clip-path: inset(calc(100% - 44px) var(--ub-r, 0px) 0 0 round var(--r-ctl));
}
.is-compact {
  --ub-r: calc(100% - 44px);
}
.ub-leave-to {
  opacity: 0.6;
}
.ub-enter-active .ub-item {
  animation: ub-in 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(var(--i) * 22ms + 40ms);
}
@keyframes ub-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ub-enter-active,
  .ub-leave-active {
    transition: opacity 0.15s;
  }
  .ub-enter-from,
  .ub-leave-to {
    clip-path: inset(0 round var(--r-card));
    opacity: 0;
  }
  .ub-enter-active .ub-item {
    animation: none;
  }
}
</style>
