<script setup lang="ts">
defineProps<{ title?: string; body?: string; flush?: boolean }>()
</script>

<template>
  <section class="sheet overflow-hidden">
    <header v-if="title || $slots.actions" class="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 pt-[18px]" :class="flush ? 'pb-4' : ''">
      <div class="min-w-0 flex-1">
        <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">{{ title }}</h2>
        <p v-if="body" class="mt-0.5 max-w-[560px] text-[13px] leading-[19px] text-ink-2">{{ body }}</p>
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-2"><slot name="actions" /></div>
    </header>
    <div v-if="flush" class="border-t border-line"><slot /></div>
    <div v-else-if="$slots.default" class="px-5 pb-5" :class="title ? 'pt-4' : 'pt-5'"><slot /></div>
    <footer v-if="$slots.foot" class="foot flex flex-wrap items-center gap-2 px-5 py-3"><slot name="foot" /></footer>
  </section>
</template>
