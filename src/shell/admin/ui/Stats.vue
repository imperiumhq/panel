<script setup lang="ts">
defineProps<{ items: { k: string; v: string | number; sub?: string; tone?: string }[] }>()
</script>

<template>
  <div class="grid grid-cols-2 border-line md:grid-cols-[repeat(var(--n),minmax(0,1fr))]" :style="{ '--n': items.length }">
    <div v-for="(s, i) in items" :key="s.k" class="border-line px-4 py-3.5" :class="[i % 2 === 0 && 'border-r', i < items.length - 2 + (items.length % 2) && 'max-md:border-b', i < items.length - 1 ? 'md:border-r' : 'md:border-r-0']">
      <div class="text-[12px] text-ink-3">{{ s.k }}</div>
      <div class="num mt-0.5 truncate text-[17px] font-semibold tracking-[-0.02em]" :class="s.tone">{{ s.v }}<span v-if="s.sub" class="text-[13px] font-normal text-ink-3">{{ ' ' + s.sub }}</span></div>
    </div>
  </div>
</template>
