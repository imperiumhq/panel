<script setup lang="ts">
import ThemeSwitch from '../components/ui/ThemeSwitch.vue'
import Attribution from './ui/Attribution.vue'
import Lockup from './ui/Lockup.vue'
import { go } from '../lib/app/route'

withDefaults(defineProps<{ title?: string; sub?: string; width?: number; center?: boolean }>(), { width: 380 })
</script>

<template>
  <div class="auth-bg flex min-h-dvh flex-col text-ink">
    <div class="auth-frame mx-auto flex w-full max-w-[1180px] flex-1 flex-col bg-ground">
      <header class="flex h-16 shrink-0 items-center gap-3 border-b border-line px-5 sm:px-8">
        <button class="rounded-[var(--r-ctl)]" @click="go('login')"><Lockup /></button>
        <div class="ml-auto flex items-center gap-3">
          <slot name="top" />
          <ThemeSwitch />
        </div>
      </header>

      <main class="relative grid flex-1 place-items-center">
        <div class="auth-col pointer-events-none absolute inset-y-0 left-1/2 hidden -translate-x-1/2 border-x border-line sm:block" :style="{ width: `${width + 96}px` }" />
        <div class="relative w-full px-5 py-12 sm:py-16" :style="{ maxWidth: `${width + 40}px` }">
          <Transition name="auth" mode="out-in" appear>
            <div :key="title" :class="center && 'text-center'">
              <slot name="art" />
              <h1 v-if="title" class="text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">{{ title }}</h1>
              <p v-if="sub" class="mt-2.5 text-[14px] leading-[21px] text-ink-2"><slot name="sub">{{ sub }}</slot></p>
              <div class="mt-8"><slot /></div>
            </div>
          </Transition>
        </div>
      </main>

      <footer class="flex h-12 shrink-0 items-center gap-4 border-t border-line px-5 text-[12px] text-ink-3 sm:px-8">
        <Attribution />
        <span class="ml-auto flex items-center gap-4">
          <a href="#/404" class="hover:text-ink">Status</a>
          <a href="#/404" class="hover:text-ink">Privacy</a>
          <a href="#/404" class="hover:text-ink">Help</a>
        </span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.auth-bg {
  background-color: var(--page);
  background-image: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--color-ink) 7%, transparent) 0 1px, transparent 1px 7px);
}
.auth-frame {
  box-shadow:
    1px 0 0 var(--color-line),
    -1px 0 0 var(--color-line);
}
.auth-enter-active,
.auth-leave-active {
  transition:
    opacity 0.28s var(--ease-out-soft),
    filter 0.28s var(--ease-out-soft),
    transform 0.36s var(--ease-out-soft);
}
.auth-enter-from {
  opacity: 0;
  filter: blur(3px);
  transform: translateY(8px);
}
.auth-leave-to {
  opacity: 0;
  filter: blur(2px);
}
</style>
