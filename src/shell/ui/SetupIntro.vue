<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import LogoAnimated from './LogoAnimated.vue'

const props = defineProps<{ short?: boolean }>()
const emit = defineEmits<{ reveal: []; done: [] }>()
const glideMs = props.short ? 540 : 760
const lock = ref<HTMLElement>()
const big = window.innerWidth < 640 ? 34 : 48
const phase = ref<'draw' | 'glide'>('draw')
const move = ref('')
const timers: ReturnType<typeof setTimeout>[] = []
let finished = false

function target() {
  const els = [...document.querySelectorAll<HTMLElement>('[data-brand]')]
  return els.find((e) => e.getBoundingClientRect().width > 0)
}

function glide() {
  const t = target()
  const el = lock.value
  if (!t || !el) return finish()
  const a = el.getBoundingClientRect()
  const b = t.querySelector('.ihq')!.getBoundingClientRect()
  const s = b.height / a.height
  move.value = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${s})`
  phase.value = 'glide'
  timers.push(setTimeout(() => emit('reveal'), props.short ? 260 : 380))
  timers.push(setTimeout(finish, glideMs + 60))
}

function finish() {
  if (finished) return
  finished = true
  timers.forEach(clearTimeout)
  emit('reveal')
  emit('done')
}

function skip(e: KeyboardEvent) {
  if (e.key === 'Escape') finish()
}

onMounted(() => {
  timers.push(setTimeout(glide, props.short ? 640 : 1950))
  window.addEventListener('keydown', skip)
})
onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
  window.removeEventListener('keydown', skip)
})
</script>

<template>
  <div class="fixed inset-0 z-[100]" :class="short && 'short'" aria-hidden="true">
    <div class="intro-bg absolute inset-0 bg-ground transition-opacity duration-[700ms] ease-[var(--ease-out-soft)]" :class="phase === 'glide' && 'opacity-0'">
      <div class="intro-grid absolute inset-0" />
    </div>
    <div class="absolute inset-0 grid place-items-center">
      <span
        ref="lock"
        class="origin-top-left will-change-transform"
        :style="{ transform: move || 'none', transition: move ? `transform ${glideMs}ms cubic-bezier(0.65, 0, 0.2, 1)` : 'none' }"
      >
        <LogoAnimated :size="big" />
      </span>
    </div>
  </div>
</template>

<style scoped>
.intro-grid {
  background-image:
    linear-gradient(color-mix(in srgb, var(--color-ink) 6%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--color-ink) 6%, transparent) 1px, transparent 1px);
  background-size: 56px 56px;
  background-position: center;
  -webkit-mask-image: radial-gradient(closest-side, #000 30%, transparent);
  mask-image: radial-gradient(closest-side, #000 30%, transparent);
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  animation: grid-in 1.6s cubic-bezier(0.23, 1, 0.32, 1) 0.1s both;
}
.short .intro-bg {
  transition-duration: 460ms;
}
.short .intro-grid {
  animation-duration: 0.9s;
  animation-delay: 0s;
}
.short :deep(.ihq) {
  --ihq-ease: cubic-bezier(0.16, 1, 0.3, 1);
}
.short :deep(.ihq *) {
  animation-duration: 0.45s !important;
}
.short :deep(.ihq-ls),
.short :deep(.ihq-rs) {
  animation-delay: 0.22s !important;
}
.short :deep(.ihq-a) {
  animation-delay: 0.3s !important;
}
@keyframes grid-in {
  from {
    -webkit-mask-size: 0 0;
    mask-size: 0 0;
    opacity: 0;
  }
  to {
    -webkit-mask-size: 110vmax 110vmax;
    mask-size: 110vmax 110vmax;
    opacity: 1;
  }
}
</style>
