<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import DitherChart from './DitherChart.vue'
import Seg from './ui/Seg.vue'
import Bone from './skel/Bone.vue'
import Loaded from './skel/Loaded.vue'
import { events, limits, samples as liveSamples, type Range, type Sample } from '../lib/runtime'
import { message } from '../lib/api/client'
import { live, onBack } from '../lib/api/health'
import { hasPlayers } from '../lib/features'
import { current } from '../lib/app/data'
import { usageSamples } from '../lib/api/usage'
import { currentId } from '../lib/app/data'

const metric = ref<'cpu' | 'mem' | 'players'>('cpu')
const range = ref<Range>('1h')
const past = ref<Sample[] | null>(null)
const error = ref('')
async function load() {
  const [id, r] = [currentId.value, range.value]
  if (r === 'live') return
  error.value = ''
  try {
    const x = await usageSamples(id, r)
    if (currentId.value === id && range.value === r) past.value = x
  } catch (e) {
    if (currentId.value === id && range.value === r) error.value = message(e)
  }
}
watch([currentId, range], () => ((past.value = null), load()), { immediate: true })
onBack(load)
const timer = setInterval(() => document.visibilityState === 'visible' && load(), 60_000)
onBeforeUnmount(() => clearInterval(timer))

const samples = computed(() => (range.value === 'live' ? liveSamples.value.map((s) => (limits.cpu ? { ...s, cpu: (s.cpu / limits.cpu) * 100 } : s)) : (past.value ?? [])))
const most = computed(() => ({ cpu: 100, mem: limits.memGiB, players: limits.slots }))
const empty = computed(() => samples.value.length < 2 || (metric.value === 'players' && samples.value.every((s) => s.players === null)))
const why = computed(() => {
  if (range.value === 'live') return live() ? 'Waiting for the first numbers' : 'The server is not running'
  if (metric.value === 'players' && samples.value.length > 1) return 'The game did not say how many players were on'
  return `Nothing recorded in the last ${range.value === '1h' ? 'hour' : '24 hours'}`
})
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
          ...(hasPlayers(current().game) ? [{ id: 'players' as const, label: 'Players' }] : []),
        ]"
      />
      <div class="ml-auto flex items-center gap-4">
        <span v-if="events.length" class="hidden items-center gap-3.5 text-[12px] text-ink-3 2xl:flex">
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
      <Loaded :until="range === 'live' || !!past || !!error">
        <template #skeleton>
          <div class="flex h-[236px] flex-col justify-between py-2">
            <div v-for="i in 5" :key="i" class="flex items-center gap-3">
              <Bone class="h-2 w-7" />
              <span class="h-px flex-1 bg-line" />
            </div>
          </div>
          <div class="mt-1 h-7" />
        </template>
        <div v-if="error || empty" class="grid h-[264px] place-items-center px-4 text-center text-[13px]" :role="error ? 'alert' : undefined">
          <span>{{ error || why }}<button v-if="error" class="ml-2 font-medium underline underline-offset-2" @click="load">Try again</button></span>
        </div>
        <DitherChart v-else :samples="samples" :most="most" :metric="metric" :events="events" :animate-key="`${metric}-${range}`" />
      </Loaded>
    </div>
  </section>
</template>
