<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

withDefaults(defineProps<{ title: string; body?: string; width?: number }>(), { width: 420 })
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
const card = ref<HTMLElement>()
onMounted(() => {
  document.addEventListener('keydown', onKey)
  nextTick(() => card.value?.querySelector<HTMLElement>('input:not([type=hidden]), textarea')?.focus())
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="modal-back fixed inset-0 z-[90] grid place-items-center bg-[rgb(23_23_23/0.28)] p-4 sm:p-6 backdrop-blur-[3px]" @mousedown.self="emit('close')">
      <div ref="card" class="modal-card overflow-hidden rounded-[16px] bg-ground text-ink shadow-[0_0_0_1px_rgb(23_23_23/0.08),0_24px_64px_-16px_rgb(23_23_23/0.35),0_4px_12px_-4px_rgb(23_23_23/0.12)]" :style="{ width: `${width}px`, maxWidth: 'calc(100vw - 2rem)' }">
        <div class="px-5 pb-4 pt-5">
          <h3 class="text-[15px] font-semibold tracking-[-0.015em]">{{ title }}</h3>
          <p v-if="body" class="mt-1 text-[13px] leading-[20px] text-ink-2">{{ body }}</p>
          <div v-if="$slots.default" class="mt-4"><slot /></div>
        </div>
        <footer class="foot flex items-center gap-2 px-4 py-3">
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
