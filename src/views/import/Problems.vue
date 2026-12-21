<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../components/Ico.vue'
import type { Problem } from './types'

defineProps<{ list: Problem[] }>()
const open = ref<string[]>([])
const key = (p: Problem) => `${p.level}${p.group}${p.title}`
const toggle = (k: string) => (open.value = open.value.includes(k) ? open.value.filter((x) => x !== k) : [...open.value, k])
</script>

<template>
  <ul class="divide-y divide-line">
    <li v-for="p in list" :key="key(p)" class="px-4 py-3.5">
      <div class="flex items-start gap-3">
        <Ico :name="p.level === 'note' ? 'info' : 'warning'" class="mt-[2px] shrink-0 text-[15px]" :class="{ 'text-bad': p.level === 'stop', 'text-warn': p.level === 'warn', 'text-ink-2': p.level === 'note' }" />
        <div class="min-w-0 flex-1">
          <p class="text-[13.5px] font-medium leading-[19px]">{{ p.title }}</p>
          <p v-if="p.body" class="text-[13px] leading-[19px] text-ink-2">{{ p.body }}</p>
          <button v-if="p.total" type="button" class="mt-1 text-[13px] font-medium hover:underline" :aria-expanded="open.includes(key(p))" @click="toggle(key(p))">{{ open.includes(key(p)) ? 'Hide' : p.total === 1 ? 'Show it' : `Show all ${p.total}` }}</button>
          <ul v-if="open.includes(key(p))" class="scroll-thin mt-2 grid max-h-[260px] grid-cols-[minmax(0,1fr)] gap-1 overflow-y-auto text-[13px] leading-[19px]">
            <li v-for="(x, i) in p.items" :key="i" class="break-words">{{ x }}</li>
            <li v-if="p.total > p.items.length">And {{ p.total - p.items.length }} more</li>
          </ul>
        </div>
      </div>
    </li>
  </ul>
</template>
