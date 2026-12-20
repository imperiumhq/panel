<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import { dismiss, toasts, type Toast } from '../../lib/toast'
import { toastPrefs } from '../../lib/toastprefs'

const hover = ref(false)
const heights = ref<Record<number, number>>({})
const list = computed(() => [...toasts].reverse())
const top = computed(() => toastPrefs.place.startsWith('top'))
const right = computed(() => toastPrefs.place.endsWith('right'))
const stack = computed(() => toastPrefs.style === 'stack')

const tone = (t: Toast) => t.tone ?? 'good'
const icon = (t: Toast) => (tone(t) === 'bad' ? 'close' : tone(t) === 'info' ? 'sparkle' : 'check')
const color = (t: Toast) => (tone(t) === 'bad' ? 'bad' : tone(t) === 'info' ? 'accent' : 'good')

function measure(id: number, el: unknown) {
  if (el instanceof HTMLElement && heights.value[id] !== el.offsetHeight) heights.value[id] = el.offsetHeight
}

function place(i: number) {
  if (!stack.value) return {}
  const dir = top.value ? 1 : -1
  if (hover.value) {
    let off = 0
    for (let k = 0; k < i; k++) off += (heights.value[list.value[k]!.id] ?? 60) + 8
    return { transform: `translateY(${dir * off}px)`, zIndex: 10 - i }
  }
  return { transform: `translateY(${dir * i * 10}px) scale(${1 - i * 0.05})`, opacity: i > 2 ? 0 : 1, zIndex: 10 - i }
}

const frame = computed(() => {
  const lead = list.value[0]
  const h = lead ? (heights.value[lead.id] ?? 60) : 0
  if (!stack.value) return {}
  if (!hover.value) return { height: `${h + Math.min(list.value.length - 1, 2) * 10}px` }
  return { height: `${list.value.reduce((s, t) => s + (heights.value[t.id] ?? 60) + 8, -8)}px` }
})
</script>

<template>
  <div
    class="toasts pointer-events-none fixed z-[80] w-[min(360px,calc(100vw-24px))]"
    :class="[top ? 'top-4' : 'bottom-[76px]', right ? 'right-4' : 'left-1/2 -translate-x-1/2', stack ? 'is-stack' : 'flex gap-2', !stack && (top ? 'flex-col' : 'flex-col-reverse'), `s-${toastPrefs.style}`, top ? 'from-top' : 'from-bottom']"
    :style="frame"
    @mouseenter="hover = true"
    @mouseleave="hover = false"
  >
    <TransitionGroup name="toast">
      <div
        v-for="(t, i) in list"
        :key="t.id"
        :ref="(el) => measure(t.id, el)"
        class="toast pointer-events-auto flex items-start gap-3 px-3.5 py-3 text-[13px]"
        :class="[`tone-${color(t)}`, stack && 'absolute inset-x-0', stack && (top ? 'top-0' : 'bottom-0')]"
        :style="place(i)"
      >
        <span v-if="toastPrefs.style !== 'bar'" class="ico grid h-[19px] shrink-0 place-items-center">
          <span class="dot grid size-[18px] place-items-center rounded-full">
            <Ico :name="icon(t)" class="glyph" />
          </span>
        </span>
        <span class="min-w-0 flex-1">
          <span class="block leading-[19px] font-medium tracking-[-0.01em]">{{ t.title }}</span>
          <span v-if="t.body" class="sub mt-0.5 block text-[12.5px] leading-[18px]">{{ t.body }}</span>
        </span>
        <button v-if="t.action" class="act h-[19px] shrink-0 text-[12.5px] font-medium hover:underline" @click="(t.action.run(), dismiss(t.id))">{{ t.action.label }}</button>
        <button class="x -mr-1 grid h-[19px] shrink-0 place-items-center" aria-label="Dismiss" @click="dismiss(t.id)"><Ico name="close" class="text-[14px]" /></button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts.is-stack {
  transition: height 0.4s var(--ease-out-soft);
}
.toasts:not(.is-stack) .toast {
  position: relative;
}
.is-stack .toast {
  position: absolute;
}
.toast {
  border-radius: calc(var(--r-ctl, 10px) + 2px);
  background: var(--color-ground);
  color: var(--color-ink);
  box-shadow:
    0 0 0 1px var(--color-line),
    0 12px 32px -12px rgb(0 0 0 / 0.18),
    0 2px 6px -2px rgb(0 0 0 / 0.08);
  transition:
    transform 0.4s var(--ease-out-soft),
    opacity 0.3s var(--ease-out-soft);
}
.sub {
  color: var(--color-ink-2);
}
.x {
  color: var(--color-ink-3);
}
.x:hover {
  color: var(--color-ink);
}
.act {
  color: var(--color-accent);
}
.glyph {
  font-size: 11px;
  color: #fff;
}
.tone-good .dot {
  background: var(--color-good);
}
.tone-bad .dot {
  background: var(--color-bad);
}
.tone-accent .dot {
  background: var(--color-accent);
}

.s-minimal .dot,
.s-stack .dot {
  background: none !important;
}
.s-minimal .glyph,
.s-stack .glyph {
  font-size: 16px;
}
.s-minimal .tone-good .glyph,
.s-stack .tone-good .glyph {
  color: var(--color-good);
}
.s-minimal .tone-bad .glyph,
.s-stack .tone-bad .glyph {
  color: var(--color-bad);
}
.s-minimal .tone-accent .glyph,
.s-stack .tone-accent .glyph {
  color: var(--color-accent);
}

.s-inverted .toast {
  background: var(--color-ink);
  color: var(--color-ground);
  box-shadow:
    0 0 0 1px color-mix(in oklab, var(--color-ink) 80%, var(--color-ground)),
    0 14px 34px -12px rgb(0 0 0 / 0.35);
}
.s-inverted .sub {
  color: color-mix(in oklab, var(--color-ground) 68%, var(--color-ink));
}
.s-inverted .x {
  color: color-mix(in oklab, var(--color-ground) 55%, var(--color-ink));
}
.s-inverted .x:hover {
  color: var(--color-ground);
}
.s-inverted .act {
  color: color-mix(in oklab, var(--color-accent) 55%, var(--color-ground));
}

.s-bar .toast {
  padding-left: 18px;
  overflow: hidden;
}
.s-bar .toast::before {
  content: '';
  position: absolute;
  inset: 10px auto 10px 8px;
  width: 3px;
  border-radius: 3px;
}
.s-bar .tone-good::before {
  background: var(--color-good);
}
.s-bar .tone-bad::before {
  background: var(--color-bad);
}
.s-bar .tone-accent::before {
  background: var(--color-accent);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.32s var(--ease-out-soft),
    filter 0.32s var(--ease-out-soft),
    transform 0.4s var(--ease-spring);
}
.from-bottom .toast-enter-from {
  opacity: 0;
  filter: blur(4px);
  transform: translateY(14px) scale(0.96);
}
.from-top .toast-enter-from {
  opacity: 0;
  filter: blur(4px);
  transform: translateY(-14px) scale(0.96);
}
.toast-leave-to {
  opacity: 0 !important;
  filter: blur(3px);
}
.toasts:not(.is-stack) .toast-leave-active {
  position: absolute;
  width: 100%;
}
@media (prefers-reduced-motion: reduce) {
  .toast,
  .toast-enter-active,
  .toast-leave-active {
    transition: opacity 0.2s;
  }
}
</style>
