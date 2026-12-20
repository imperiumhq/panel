<script setup lang="ts">
import Ico from '../Ico.vue'

defineProps<{ name: string; reason?: string | null; retry?: () => void; compact?: boolean }>()
</script>

<template>
  <div class="flex items-start gap-3" :class="compact ? 'px-4 py-3.5' : 'px-5 py-5'" role="alert">
    <Ico name="warning" class="mt-[3px] shrink-0 text-[15px] text-bad" />
    <div class="min-w-0 flex-1">
      <div class="text-[13.5px] font-medium">{{ name }} failed to load</div>
      <p class="mt-0.5 text-[12.5px] leading-[18px] text-ink-2">{{ reason || 'Something in the plugin went wrong.' }} The rest of the panel still works.</p>
    </div>
    <button v-if="retry" class="btn btn-quiet h-7 shrink-0 px-2.5 text-[12px]" @click="retry"><Ico name="restart" class="text-[13px]" />Try again</button>
  </div>
</template>
