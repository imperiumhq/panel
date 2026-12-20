<script setup lang="ts">
import Ico from '../../../components/Ico.vue'
import { go } from '../../../lib/app/route'

defineProps<{ title: string; body?: string; back?: { n: string; to: string } }>()
</script>

<template>
  <section class="pb-6 pt-7 sm:pt-9">
    <button v-if="back" class="-ml-0.5 mb-3 flex items-center gap-1 text-[12.5px] font-medium text-ink-3 transition-colors hover:text-ink" @click="go(back.to)">
      <Ico name="arrowleft" class="text-[14px]" />{{ back.n }}
    </button>
    <div class="flex flex-wrap items-end gap-x-6 gap-y-4">
      <div class="min-w-0 flex-1 basis-[280px]">
        <div class="flex min-w-0 items-center gap-3">
          <slot name="icon" />
          <h1 class="truncate text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]">{{ title }}</h1>
          <slot name="status" />
        </div>
        <p v-if="body || $slots.body" class="mt-2.5 max-w-[640px] text-[13.5px] leading-[20px] text-ink-2"><slot name="body">{{ body }}</slot></p>
      </div>
      <div v-if="$slots.default" class="flex flex-wrap items-center gap-2"><slot /></div>
    </div>
  </section>
</template>
