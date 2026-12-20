<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { path } from '../../lib/app/route'

withDefaults(defineProps<{ align?: 'left' | 'right'; width?: number }>(), { align: 'left', width: 248 })
const open = ref(false)
const root = ref<HTMLElement>()

const toggle = () => (open.value = !open.value)
const close = () => (open.value = false)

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
watch(path, close)
</script>

<template>
  <div ref="root" class="relative">
    <slot name="trigger" :open="open" :toggle="toggle" />
    <Transition name="drop">
      <div
        v-if="open"
        class="menu absolute top-full z-50 mt-1.5 p-1"
        :class="align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'"
        :style="{ width: `${width}px` }"
        @click="close"
      >
        <slot :close="close" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.drop-enter-active,
.drop-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    filter 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.drop-enter-from,
.drop-leave-to {
  opacity: 0;
  filter: blur(2px);
  transform: translateY(-4px) scale(0.97);
}
@media (prefers-reduced-motion: reduce) {
  .drop-enter-active,
  .drop-leave-active {
    transition: opacity 0.15s;
  }
  .drop-enter-from,
  .drop-leave-to {
    filter: none;
    transform: none;
  }
}
</style>
