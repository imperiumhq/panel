<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{ length?: number; state?: 'idle' | 'busy' | 'bad' | 'good'; autofocus?: boolean }>(), { length: 6, state: 'idle', autofocus: true })
const emit = defineEmits<{ done: [code: string] }>()
const digits = ref<string[]>(Array(props.length).fill(''))
const boxes = ref<HTMLInputElement[]>([])

function focus(i: number) {
  nextTick(() => boxes.value[Math.max(0, Math.min(props.length - 1, i))]?.focus())
}

function check() {
  if (digits.value.every((d) => d)) emit('done', digits.value.join(''))
}

function onInput(i: number, e: Event) {
  const v = (e.target as HTMLInputElement).value.replace(/\D/g, '')
  if (v.length > 1) return fill(v, i)
  digits.value[i] = v
  if (v) focus(i + 1)
  check()
}

function fill(v: string, from = 0) {
  const chars = v.replace(/\D/g, '').slice(0, props.length - from).split('')
  chars.forEach((c, k) => (digits.value[from + k] = c))
  focus(from + chars.length)
  check()
}

function onPaste(i: number, e: ClipboardEvent) {
  e.preventDefault()
  fill(e.clipboardData?.getData('text') ?? '', i)
}

function onKey(i: number, e: KeyboardEvent) {
  if (e.key === 'Backspace' && !digits.value[i]) {
    digits.value[i - 1] = ''
    focus(i - 1)
  } else if (e.key === 'ArrowLeft') focus(i - 1)
  else if (e.key === 'ArrowRight') focus(i + 1)
}

function clear() {
  digits.value = Array(props.length).fill('')
  focus(0)
}

defineExpose({ clear, fill })
onMounted(() => props.autofocus && focus(0))
</script>

<template>
  <div class="otp flex items-center gap-2" :class="state === 'bad' && 'shake'">
    <template v-for="(d, i) in digits" :key="i">
      <span v-if="length === 6 && i === 3" class="h-px w-2.5 shrink-0 bg-edge" />
      <input
        :ref="(el) => (boxes[i] = el as HTMLInputElement)"
        :value="d"
        inputmode="numeric"
        autocomplete="one-time-code"
        maxlength="6"
        :disabled="state === 'busy' || state === 'good'"
        :aria-label="`Digit ${i + 1}`"
        class="field num h-12 w-0 min-w-0 flex-1 px-0 text-center font-mono text-[20px] font-medium caret-accent disabled:opacity-100"
        :class="[state === 'bad' && '!shadow-[0_0_0_1px_var(--color-bad)]', state === 'good' && '!bg-ground !shadow-[0_0_0_1px_var(--color-good)]', d && state === 'idle' && 'bg-ground shadow-[0_0_0_1px_var(--ctl-edge)]']"
        @input="onInput(i, $event)"
        @paste="onPaste(i, $event)"
        @keydown="onKey(i, $event)"
        @focus="($event.target as HTMLInputElement).select()"
      />
    </template>
  </div>
</template>

<style scoped>
.shake {
  animation: shake 0.36s var(--ease-out-soft);
}
@keyframes shake {
  20%,
  60% {
    transform: translateX(-5px);
  }
  40%,
  80% {
    transform: translateX(5px);
  }
}
</style>
