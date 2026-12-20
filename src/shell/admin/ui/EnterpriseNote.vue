<script setup lang="ts">
import Ico from '../../../components/Ico.vue'

withDefaults(defineProps<{ title: string; body: string; link?: boolean }>(), { link: true })
</script>

<template>
  <div class="flex items-start gap-3 px-4 py-3.5">
    <Ico name="lock" class="mt-px shrink-0 text-[14px] text-ink-2" />
    <p class="min-w-0 flex-1 text-[12.5px] leading-[19px] text-ink-2">
      <span class="font-medium text-ink">{{ title }}</span>
      {{ ' ' + body }}
      <a v-if="link" href="https://cloud.imperiumpanel.com/enterprise" target="_blank" rel="noopener" class="font-medium text-ink hover:underline">About Enterprise</a>
    </p>
  </div>
</template>
