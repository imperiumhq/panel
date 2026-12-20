<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import DitherChart from './DitherChart.vue'
import Seg from './ui/Seg.vue'
import Bone from './skel/Bone.vue'
import Loaded from './skel/Loaded.vue'
import { events, history1h, history24h, live, type Range, type Sample } from '../lib/mock'
import { live as liveApi } from '../lib/api/client'
import { usageSamples } from '../lib/api/usage'
import { currentId } from '../lib/app/data'

const metric = ref<'cpu' | 'mem' | 'players'>('cpu')
const range = ref<Range>('1h')
const past = ref<Sample[]>([])
if (liveApi)
  watch(
    [currentId, range],
    ([id, r]) => {
      if (r === 'live') return
      usageSamples(id, r)
        .then((x) => currentId.value === id && range.value === r && (past.value = x))
        .catch(() => (past.value = []))
    },
    { immediate: true },
  )
const samples = computed(() => (range.value === 'live' ? live.value : liveApi ? past.value : range.value === '1h' ? history1h : history24h))
</script>

<template>
  <section class="sheet p-1.5">
    <header class="flex min-h-11 flex-wrap items-center gap-3 py-1.5 pl-3 pr-1.5">
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Performance</h2>
      <Seg
        v-model="metric"
        :options="[
          { id: 'cpu', label: 'CPU' },
          { id: 'mem', label: 'Memory' },
          { id: 'players', label: 'Players' },
        ]"
      />
      <div class="ml-auto flex items-center gap-4">
        <span class="hidden items-center gap-3.5 text-[12px] text-ink-3 2xl:flex">
          <span class="flex items-center gap-1.5"><span class="size-1.5 rounded-full bg-good" />Started</span>
          <span class="flex items-center gap-1.5"><span class="size-1.5 rounded-full bg-accent" />Backup</span>
          <span class="flex items-center gap-1.5"><span class="size-1.5 rounded-full bg-warn" />Lag</span>
          <span class="flex items-center gap-1.5"><span class="size-1.5 rounded-full bg-ink" />Restart</span>
        </span>
        <Seg
          v-model="range"
          :options="[
            { id: 'live', label: 'Live' },
            { id: '1h', label: '1 hour' },
            { id: '24h', label: '24 hours' },
          ]"
        />
      </div>
    </header>
    <div class="inset px-3 pb-2 pt-3">
      <Loaded id="srv-perf">
        <template #skeleton>
          <div class="flex h-[236px] flex-col justify-between py-2">
            <div v-for="i in 5" :key="i" class="flex items-center gap-3">
              <Bone class="h-2 w-7" />
              <span class="h-px flex-1 bg-line" />
            </div>
          </div>
          <div class="mt-1 h-7" />
        </template>
        <DitherChart :samples="samples" :metric="metric" :events="events" :animate-key="`${metric}-${range}`" />
      </Loaded>
    </div>
  </section>
</template>
