<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Ico, { type IconRole } from '../Ico.vue'

export type MenuItem = { label: string; icon?: IconRole; kbd?: string; danger?: boolean; sep?: boolean; run?: () => void }

withDefaults(defineProps<{ items: MenuItem[]; align?: 'left' | 'right'; width?: number }>(), { align: 'right', width: 208 })
const open = ref(false)
const root = ref<HTMLElement>()

function onDoc(e: MouseEvent) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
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
  <div ref="root" class="relative">
    <slot :open="open" :toggle="() => (open = !open)">
      <button class="icon-btn" :aria-expanded="open" :class="open && '!bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] !text-ink'" title="More" @click.stop="open = !open">
        <Ico name="more" class="text-[16px]" />
      </button>
    </slot>
    <Transition name="menu">
      <div
        v-if="open"
        class="menu absolute top-full z-50 mt-1.5 p-1"
        :class="align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'"
        :style="{ width: `${width}px` }"
        @click.stop
      >
        <template v-for="(it, i) in items" :key="i">
          <div v-if="it.sep" class="mx-2 my-1 h-px bg-line" />
          <button
            v-else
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
