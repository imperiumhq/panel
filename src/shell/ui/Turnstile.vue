<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Spin from './Spin.vue'

const state = ref<'wait' | 'ok'>('wait')
onMounted(() => setTimeout(() => (state.value = 'ok'), 1400))
</script>

<template>
  <div class="flex h-[52px] items-center gap-3 rounded-[var(--r-inner)] bg-surface px-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]" aria-label="Captcha">
    <span class="grid size-5 place-items-center">
      <Spin v-if="state === 'wait'" :size="16" class="text-ink-3" />
      <span v-else class="grid size-[18px] place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[11px]" /></span>
    </span>
    <span class="text-[13px]" :class="state === 'ok' ? 'text-ink' : 'text-ink-2'">{{ state === 'ok' ? 'Success' : 'Checking you are human' }}</span>
    <span class="ml-auto text-right font-mono text-[10px] uppercase leading-[13px] tracking-[0.06em] text-ink-3">Cloudflare<br />Turnstile</span>
  </div>
</template>
