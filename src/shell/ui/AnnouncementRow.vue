<script setup lang="ts">
import Ico from '../../components/Ico.vue'
import type { Announcement } from '../../lib/api/contract'

defineProps<{ item: Announcement }>()
const emit = defineEmits<{ close: [] }>()
const looks = { info: ['megaphone', 'text-accent'], warn: ['warning', 'text-warn'], bad: ['warning', 'text-bad'] } as const
</script>

<template>
  <div class="flex items-start gap-3 bg-ground px-4 py-2.5 text-[13px] leading-[19px] text-ink">
    <Ico :name="looks[item.tone][0]" class="mt-[2px] shrink-0 text-[15px]" :class="looks[item.tone][1]" />
    <p class="min-w-0 flex-1 [overflow-wrap:anywhere]">
      <span class="font-medium">{{ item.title }}</span>
      <span v-if="item.body" class="whitespace-pre-line text-ink-2">{{ ' ' + item.body }}</span>
      <a v-if="item.link" :href="item.link.url" target="_blank" rel="noopener noreferrer" class="ml-1.5 font-medium text-accent hover:text-accent-deep">{{ item.link.label }}</a>
    </p>
    <button v-if="item.dismissible" type="button" class="icon-btn -my-0.5 size-7 shrink-0" title="Close" aria-label="Close this announcement" @click="emit('close')"><Ico name="close" class="text-[14px]" /></button>
  </div>
</template>
