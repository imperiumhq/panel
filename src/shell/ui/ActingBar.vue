<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Spin from './Spin.vue'
import { goBackToSelf, user } from '../../lib/api/session'

const bar = ref<HTMLElement>()
const root = document.documentElement
let size: ResizeObserver | undefined

watch(bar, (el) => {
  size?.disconnect()
  root.toggleAttribute('data-acting', !!el)
  if (!el) return
  size = new ResizeObserver(() => root.style.setProperty('--acting', `${el.offsetHeight}px`))
  size.observe(el)
})
onBeforeUnmount(() => {
  size?.disconnect()
  root.removeAttribute('data-acting')
})

const busy = ref(false)
async function back() {
  busy.value = true
  await goBackToSelf()
  busy.value = false
}
</script>

<template>
  <div v-if="user?.staff" ref="bar" class="sticky top-0 z-[45] border-b border-line bg-ground text-ink" role="status">
    <div class="mx-auto flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1.5 text-[13px] sm:px-8">
      <Ico name="eye" class="shrink-0 text-[15px] text-warn" />
      <p class="min-w-0 flex-1 leading-[18px]">You are signed in as <span class="font-medium">{{ user.username }}</span>. What you do here is logged with your name, {{ user.staff }}.</p>
      <button type="button" class="btn btn-quiet h-8 shrink-0" :disabled="busy" @click="back"><Spin v-if="busy" />Back to my account</button>
    </div>
  </div>
</template>

<style>
[data-acting] .chrome-bar.sticky,
[data-acting] .topbar.sticky {
  top: var(--acting, 45px);
}
[data-acting] aside.side.fixed {
  margin-top: calc(var(--demo-bar, 0px) + var(--acting, 45px));
  max-height: calc(100dvh - var(--acting, 45px));
}
</style>
