<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../components/Ico.vue'
import ThemeSwitch from '../components/ui/ThemeSwitch.vue'
import { canChange } from '../lib/customize'
import LogoAnimated from './ui/LogoAnimated.vue'

type WizardStep = { name: string; sub?: string; state?: 'todo' | 'done' | 'skipped' }

const props = defineProps<{ label: string; steps: WizardStep[]; at: number; reached: number; title: string; body?: string; hold?: boolean; reveal?: boolean; hideBrand?: boolean; free?: boolean; focusTitle?: boolean }>()
const emit = defineEmits<{ jump: [i: number] }>()
const pct = computed(() => Math.round(((props.at + 1) / props.steps.length) * 100))
const done = (i: number) => (props.free ? props.steps[i]?.state === 'done' && i !== props.at : i < props.reached && i !== props.at)
const filled = (i: number) => done(i) || (!props.free && i <= props.at)
const heading = ref<HTMLElement>()
const arrived = () => props.focusTitle && heading.value?.focus({ preventScroll: true })
</script>

<template>
  <div class="page flex min-h-dvh flex-col text-ink" :class="{ 'iq-hold': hold, 'iq-reveal': reveal }">
    <header class="chrome-bar sticky top-0 z-30">
      <div class="mx-auto flex h-14 max-w-[1120px] items-center gap-3 px-4 sm:px-8">
        <span data-brand="top" class="min-w-0" :class="hideBrand && 'invisible'"><slot name="brand"><LogoAnimated still :size="22" /></slot></span>
        <div class="iq-rise ml-auto flex items-center gap-3" style="--d: 40ms">
          <slot name="top" />
          <ThemeSwitch v-if="canChange('mode')" />
        </div>
      </div>
      <div class="h-px lg:hidden">
        <div class="h-[2px] -translate-y-px bg-accent transition-[width] duration-500 ease-[var(--ease-out-soft)]" :style="{ width: `${pct}%` }" />
      </div>
    </header>

    <div class="mx-auto grid w-full max-w-[1120px] flex-1 grid-cols-1 gap-8 px-4 pb-28 pt-6 sm:px-8 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-12 lg:pt-10">
      <nav class="hidden lg:block" aria-label="Steps">
        <div class="sticky top-[96px]">
          <ol class="pt-1">
            <li v-for="(s, i) in steps" :key="s.name" class="iq-rise relative pb-5 last:pb-0" :style="{ '--d': `${120 + i * 40}ms` }">
              <span
                v-if="i < steps.length - 1"
                class="absolute left-[9px] top-[24px] h-[calc(100%-26px)] w-0 border-l transition-colors duration-500"
                :class="done(i) || (!free && i < at) ? 'border-solid border-accent' : free ? 'border-solid border-line' : 'border-dashed border-edge'"
              />
              <button class="step-btn group flex w-full items-start gap-3 text-left disabled:cursor-default" :disabled="!free && i > reached" :aria-current="i === at ? 'step' : undefined" @click="emit('jump', i)">
                <span
                  class="relative grid size-[19px] shrink-0 place-items-center rounded-full transition-[background-color,box-shadow] duration-300"
                  :class="filled(i) ? 'bg-accent text-white' : i === at ? 'bg-ground shadow-[inset_0_0_0_1.5px_var(--color-accent)]' : 'bg-ground shadow-[inset_0_0_0_1px_var(--color-edge)]'"
                >
                  <Ico v-if="filled(i)" name="check" class="text-[11px]" />
                </span>
                <span class="-mt-px min-w-0">
                  <span class="block text-[13.5px] leading-[20px] transition-colors" :class="i === at ? 'font-medium text-ink' : free || i <= reached ? 'text-ink-2 group-hover:text-ink' : 'text-ink-3'">{{ s.name }}</span>
                  <span v-if="s.sub && (free ? i !== at : i < at || done(i))" class="block truncate text-[12px] leading-[17px]" :class="free ? 'text-ink-2' : 'text-ink-3'">{{ s.sub }}</span>
                </span>
              </button>
            </li>
          </ol>
          <slot name="rail" />
        </div>
      </nav>

      <main class="min-w-0 max-w-[660px]">
        <p class="num iq-rise mb-3 text-[12.5px] lg:hidden" :class="free ? 'text-ink-2' : 'text-ink-3'" style="--d: 80ms">Step {{ at + 1 }} of {{ steps.length }}</p>
        <Transition name="step" mode="out-in" @after-enter="arrived">
          <section :key="at" class="sheet iq-rise overflow-hidden" style="--d: 60ms">
            <header class="px-5 pb-1 pt-5 sm:px-6 sm:pt-6">
              <h1 ref="heading" class="iq-rise text-[20px] font-semibold tracking-[-0.025em] outline-none" :tabindex="focusTitle ? -1 : undefined" style="--d: 160ms">{{ title }}</h1>
              <p v-if="body" class="iq-rise mt-1 text-[13.5px] leading-[20px] text-ink-2" style="--d: 230ms">{{ body }}</p>
            </header>
            <div class="px-5 pb-6 pt-5 sm:px-6"><slot /></div>
            <footer v-if="$slots.foot" class="foot iq-rise flex items-center gap-2 px-4 py-3 sm:px-5" style="--d: 380ms"><slot name="foot" /></footer>
          </section>
        </Transition>
        <slot name="after" />
      </main>
    </div>
  </div>
</template>

<style scoped>
.step-enter-active,
.step-leave-active {
  transition:
    opacity 0.24s var(--ease-out-soft),
    filter 0.24s var(--ease-out-soft),
    transform 0.34s var(--ease-out-soft);
}
.step-enter-from {
  opacity: 0;
  filter: blur(3px);
  transform: translateY(8px);
}
.step-leave-to {
  opacity: 0;
  filter: blur(2px);
  transform: translateY(-4px);
}
@media (prefers-reduced-motion: reduce) {
  .step-enter-active,
  .step-leave-active {
    transition: opacity 0.12s linear;
  }
  .step-enter-from,
  .step-leave-to {
    filter: none;
    transform: none;
  }
}
.step-btn:focus-visible {
  outline: 2px solid var(--focus-ring, var(--color-ink-3));
  outline-offset: 4px;
  border-radius: 4px;
}
</style>
