<script setup lang="ts">
import Ico from '../../components/Ico.vue'
defineProps<{ label?: string; hint?: string; error?: string; ok?: string }>()
</script>

<template>
  <div class="grid content-start gap-1.5">
    <div v-if="label || $slots.aside" class="flex items-baseline justify-between gap-3">
      <span class="text-[12.5px] font-medium text-ink-2">{{ label }}</span>
      <slot name="aside" />
    </div>
    <slot />
    <p v-if="error" class="flex items-start gap-1.5 text-[12px] leading-[17px] text-bad"><Ico name="info" class="mt-px text-[13px]" />{{ error }}</p>
    <p v-else-if="ok" class="flex items-start gap-1.5 text-[12px] leading-[17px] text-good"><Ico name="check" class="mt-px text-[13px]" />{{ ok }}</p>
    <p v-else-if="hint" class="text-[12px] leading-[17px] text-ink-3">{{ hint }}</p>
  </div>
</template>
