<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AuthShell from '../../shell/AuthShell.vue'
import type { LoginStyle } from '../../lib/api/contract'

defineProps<{ look: LoginStyle }>()

const box = ref<HTMLElement>()
const width = ref(0)
const wide = ref(window.innerWidth >= 1024)
const size = computed(() => (wide.value ? { w: 1120, h: 540 } : { w: Math.max(390, Math.round(width.value)), h: 420 }))
const scale = computed(() => (width.value ? width.value / size.value.w : 0))
let seen: ResizeObserver | undefined

onMounted(() => {
  seen = new ResizeObserver(() => {
    width.value = box.value?.clientWidth ?? 0
    wide.value = window.innerWidth >= 1024
  })
  seen.observe(box.value!)
})
onBeforeUnmount(() => seen?.disconnect())
</script>

<template>
  <div ref="box" class="preview relative overflow-hidden rounded-[var(--r-inner)]" :style="{ height: `${Math.round(size.h * scale)}px` }" role="img" aria-label="Preview of the sign-in page">
    <div v-if="scale" class="stage absolute left-0 top-0 origin-top-left" inert aria-hidden="true" :style="{ width: `${size.w}px`, height: `${size.h}px`, transform: `scale(${scale})` }">
      <AuthShell title="Welcome back" sub="Sign in to manage your servers." :look="look">
        <div class="grid gap-3.5 text-[13.5px]">
          <div class="grid gap-1.5"><span class="text-[12.5px] font-medium text-ink-2">Email or username</span><span class="field block h-10" /></div>
          <div class="grid gap-1.5"><span class="text-[12.5px] font-medium text-ink-2">Password</span><span class="field block h-10" /></div>
          <span class="btn btn-primary mt-1 h-10 w-full justify-center text-[13.5px]">Continue</span>
        </div>
      </AuthShell>
    </div>
  </div>
</template>

<style scoped>
.preview::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1px var(--color-line);
  pointer-events: none;
}
.stage :deep(.auth-root) {
  height: 100%;
}
</style>
