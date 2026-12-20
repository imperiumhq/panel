<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico, { type IconRole } from '../Ico.vue'
import Spin from '../../shell/ui/Spin.vue'

const props = withDefaults(
  defineProps<{ title: string; body?: string; icon?: IconRole; tone?: 'warn' | 'bad' | 'accent'; confirm?: string; busy?: boolean; busyLabel?: string; disabled?: boolean; error?: string; later?: string; width?: number }>(),
  { icon: 'warning', tone: 'warn', later: 'Not now', width: 440 },
)
const emit = defineEmits<{ later: []; confirm: [] }>()

const card = ref<HTMLElement>()
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && !props.busy) emit('later')
}
onMounted(() => {
  document.addEventListener('keydown', onKey)
  nextTick(() => card.value?.querySelector<HTMLElement>('input:not([type=hidden]), textarea')?.focus())
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

function go() {
  if (props.busy || props.disabled) return
  emit('confirm')
}
</script>

<template>
  <Teleport to="body">
    <div class="prompt-back fixed inset-0 z-[90] grid place-items-center bg-[rgb(23_23_23/0.28)] p-4 backdrop-blur-[3px] sm:p-6" @mousedown.self="!busy && emit('later')">
      <div
        ref="card"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="prompt-card overflow-hidden rounded-[16px] bg-ground text-ink shadow-[0_0_0_1px_rgb(23_23_23/0.08),0_24px_64px_-16px_rgb(23_23_23/0.35),0_4px_12px_-4px_rgb(23_23_23/0.12)]"
        :style="{ width: `${width}px`, maxWidth: 'calc(100vw - 2rem)' }"
      >
        <div class="px-5 pb-4 pt-5">
          <h3 class="flex items-start gap-2 text-[15px] font-semibold tracking-[-0.015em] [text-wrap:balance]">
            <Ico :name="icon" class="mt-[3px] shrink-0 text-[15px]" :class="tone === 'bad' ? 'text-bad' : tone === 'accent' ? 'text-accent' : 'text-warn'" />
            <span class="min-w-0">{{ title }}</span>
          </h3>
          <p v-if="body" class="mt-1 text-[13px] leading-[20px] text-ink-2 [text-wrap:pretty]">{{ body }}</p>
          <div v-if="$slots.default" class="mt-4"><slot /></div>
          <p v-if="error" class="mt-3 flex items-start gap-2 text-[12.5px] leading-[18px] text-bad" role="alert"><Ico name="warning" class="mt-px shrink-0 text-[13px]" />{{ error }}</p>
        </div>
        <footer class="foot flex items-center gap-2 px-4 py-3">
          <slot name="foot">
            <button class="btn btn-quiet h-8" :disabled="busy" @click="emit('later')">{{ later }}</button>
            <button v-if="confirm" class="btn btn-primary ml-auto h-8" :disabled="busy || disabled" @click="go">
              <Spin v-if="busy" :size="13" />{{ busy ? (busyLabel ?? 'Working') : confirm }}
            </button>
          </slot>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.prompt-back {
  animation: fade 0.2s var(--ease-out-soft) both;
}
.prompt-card {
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
  }
}
@media (prefers-reduced-motion: reduce) {
  .prompt-card {
    animation: fade 0.2s ease both;
  }
}
</style>
