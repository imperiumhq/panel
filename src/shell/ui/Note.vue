<script setup lang="ts">
import Ico from '../../components/Ico.vue'
withDefaults(defineProps<{ tone?: 'info' | 'warn' | 'bad' | 'good'; title: string; body?: string }>(), { tone: 'info' })
</script>

<template>
  <div class="flex items-start gap-3 rounded-[var(--r-inner)] bg-ground px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
    <Ico
      :name="tone === 'good' ? 'check' : tone === 'info' ? 'info' : 'warning'"
      class="mt-px text-[15px]"
      :class="{ 'text-accent': tone === 'info', 'text-warn': tone === 'warn', 'text-bad': tone === 'bad', 'text-good': tone === 'good' }"
    />
    <div class="min-w-0 flex-1 text-[13px] leading-[19px]">
      <p class="font-medium text-ink">{{ title }}</p>
      <p v-if="body" class="text-ink-2">{{ body }}</p>
      <slot />
    </div>
    <div v-if="$slots.action" class="shrink-0 self-center"><slot name="action" /></div>
  </div>
</template>
