<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { demo, loadDemo } from '../lib/api/demo'

const now = ref(Date.now())
const bar = ref<HTMLElement | null>(null)
let timer: ReturnType<typeof setInterval> | undefined

function offset() {
  const h = bar.value ? Math.max(0, bar.value.offsetHeight - window.scrollY) : 0
  document.documentElement.style.setProperty('--demo-bar', `${h}px`)
}

onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now()
    if (demo.nextResetAt && now.value > demo.nextResetAt + 15_000) {
      demo.nextResetAt = 0
      void loadDemo()
    }
  }, 15_000)
  window.addEventListener('scroll', offset, { passive: true })
  window.addEventListener('resize', offset)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('scroll', offset)
  window.removeEventListener('resize', offset)
  document.documentElement.style.removeProperty('--demo-bar')
})
watch(bar, () => requestAnimationFrame(offset))

const left = computed(() => {
  if (!demo.nextResetAt) return 'soon'
  const mins = Math.ceil((demo.nextResetAt - now.value) / 60_000)
  return mins <= 1 ? 'in under a minute' : `in ${mins} min`
})
</script>

<template>
  <div v-if="demo.on" ref="bar" class="demo-bar border-b border-line text-ink">
    <p class="mx-auto flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-1.5 text-[12.5px] leading-[18px]">
      <span>Live demo. Data resets every hour (next reset {{ left }}). Imperium is in public beta.</span>
      <span class="flex gap-3">
        <a class="font-medium text-accent hover:text-accent-deep" href="https://imperiumpanel.com" target="_blank" rel="noopener">imperiumpanel.com</a>
        <a class="font-medium text-accent hover:text-accent-deep" href="https://github.com/imperiumhq/panel" target="_blank" rel="noopener">Self-host it</a>
      </span>
    </p>
  </div>
</template>

<style scoped>
.demo-bar {
  background: var(--color-ground);
  position: relative;
  z-index: 40;
}
</style>

<style>
aside.side.fixed {
  margin-top: var(--demo-bar, 0px);
}
</style>
