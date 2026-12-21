<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'

withDefaults(defineProps<{ title: string; body?: string; width?: number }>(), { width: 420 })
const emit = defineEmits<{ close: [] }>()

const card = ref<HTMLElement>()
const from = document.activeElement as HTMLElement | null
const label = useId()

function onKey(e: KeyboardEvent) {
  if (e.defaultPrevented) return
  if (e.key === 'Escape') return emit('close')
  if (e.key !== 'Tab' || !card.value) return
  const all = [...card.value.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex="0"]')]
  const inside = card.value.contains(document.activeElement)
  const edge = e.shiftKey ? all[0] : all.at(-1)
  if (inside && document.activeElement !== edge && document.activeElement !== card.value) return
  e.preventDefault()
  ;(e.shiftKey ? all.at(-1) : all[0])?.focus()
}
onMounted(() => {
  document.addEventListener('keydown', onKey)
  nextTick(() => (card.value?.querySelector<HTMLElement>('input:not([type=hidden]):not([type=checkbox]), textarea') ?? card.value)?.focus())
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  if (from?.isConnected) from.focus({ preventScroll: true })
})
</script>

<template>
  <Teleport to="body">
    <div class="modal-back fixed inset-0 z-[90] grid place-items-center bg-[rgb(23_23_23/0.28)] p-4 sm:p-6 backdrop-blur-[3px]" @mousedown.self="emit('close')">
      <div ref="card" role="dialog" aria-modal="true" :aria-labelledby="label" tabindex="-1" class="modal-card flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-[16px] outline-none bg-ground text-ink shadow-[0_0_0_1px_rgb(23_23_23/0.08),0_24px_64px_-16px_rgb(23_23_23/0.35),0_4px_12px_-4px_rgb(23_23_23/0.12)]" :style="{ width: `${width}px`, maxWidth: 'calc(100vw - 2rem)' }">
        <div class="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-5">
          <h3 :id="label" class="break-words text-[15px] font-semibold tracking-[-0.015em]">{{ title }}</h3>
          <p v-if="body" class="mt-1 text-[13px] leading-[20px] text-ink-2">{{ body }}</p>
          <div v-if="$slots.default" class="mt-4"><slot /></div>
        </div>
        <footer class="foot flex shrink-0 items-center gap-2 px-4 py-3">
          <slot name="foot" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-back {
  animation: fade 0.2s var(--ease-out-soft) both;
}
.modal-card {
  animation: rise 0.36s var(--ease-spring) both;
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.97);
    filter: blur(3px);
  }
}
</style>
