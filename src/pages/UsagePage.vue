<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Bone from '../components/skel/Bone.vue'
import Loaded from '../components/skel/Loaded.vue'
import UsageChart from '../components/cross/UsageChart.vue'
import { current } from '../lib/app/data'
import { planOf, rangeLabel, rangeStep, usageFor, type UsagePoint, type UsageRange } from '../lib/crossgame'
import { live, message } from '../lib/api/client'
import { livePlan, usagePoints } from '../lib/api/usage'

const srv = computed(() => current())
const range = ref<UsageRange>('24h')
const fetched = ref<{ key: string; points: UsagePoint[]; step: number } | null>(null)
const failed = ref('')
if (live)
  watch(
    [() => srv.value.id, range],
    ([id, r]) => {
      failed.value = ''
      usagePoints(id, r)
        .then((x) => srv.value.id === id && range.value === r && (fetched.value = { key: `${id}:${r}`, ...x }))
        .catch((e) => (failed.value = message(e)))
    },
    { immediate: true },
  )
const pts = computed(() => (live ? (fetched.value?.points ?? []) : usageFor(srv.value, range.value)))
const plan = computed(() => {
  if (!live || !fetched.value) return planOf(srv.value)
  return { ...planOf(srv.value), ...livePlan() }
})
const stepSecs = computed(() => (live ? (fetched.value?.step ?? rangeStep[range.value]) : rangeStep[range.value]))
const times = computed(() => pts.value.map((p) => p.t))
const span = computed(() => (times.value.at(-1) ?? 0) - (times.value[0] ?? 0))

const on = computed(() => pts.value.filter((p) => p.cpu !== null))
const avg = (k: 'cpu' | 'mem' | 'players') => on.value.reduce((a, p) => a + (p[k] ?? 0), 0) / Math.max(1, on.value.length)
const peak = (k: 'cpuMax' | 'mem' | 'players') => Math.max(0, ...on.value.map((p) => p[k] ?? 0))

const KB = 1024
const bytes = (b: number) => (b >= KB ** 3 ? `${(b / KB ** 3).toFixed(1)} GiB` : b >= KB ** 2 ? `${(b / KB ** 2).toFixed(0)} MiB` : `${(b / KB).toFixed(0)} KiB`)
const rate = (kbs: number) => (kbs >= 1024 ? `${(kbs / 1024).toFixed(1)} MB/s` : `${Math.round(kbs)} KB/s`)
const total = computed(() => on.value.reduce((a, p) => a + ((p.rx ?? 0) + (p.tx ?? 0)) * KB * stepSecs.value, 0))
const online = computed(() => on.value.length / Math.max(1, pts.value.length))
const offHours = computed(() => ((pts.value.length - on.value.length) * stepSecs.value) / 3600)
const diskNow = computed(() => pts.value.at(-1)?.disk ?? 0)
const diskStart = computed(() => pts.value[0]?.disk ?? 0)

const memMax = computed(() => Math.ceil(plan.value.memory))
const netMax = computed(() => {
  const m = Math.max(...on.value.map((p) => Math.max(p.rx ?? 0, p.tx ?? 0)), 100)
  const step = m > 2000 ? 1000 : m > 600 ? 250 : 100
  return Math.ceil(m / step) * step
})
const quarter = (m: number) => [0, m / 4, m / 2, (m * 3) / 4, m]
const halves = (m: number) => [0, m / 2, m]

const stats = computed(() => [
  { label: 'CPU', value: `${avg('cpu').toFixed(0)}%`, sub: `Average. Peak ${peak('cpuMax').toFixed(0)}%` },
  { label: 'Memory', value: `${avg('mem').toFixed(1)} GiB`, sub: `Average of ${plan.value.memory} GiB. Peak ${peak('mem').toFixed(1)} GiB` },
  { label: 'Data sent and received', value: bytes(total.value), sub: `In ${rangeLabel[range.value]}` },
  { label: 'Online', value: `${(online.value * 100).toFixed(1)}%`, sub: offHours.value ? `Down for ${offHours.value < 1 ? `${Math.round(offHours.value * 60)} min` : `${+offHours.value.toFixed(1)} h`}` : `All of ${rangeLabel[range.value]}` },
])

const accent = 'var(--color-accent)'
const deep = 'var(--color-accent-deep)'
const ink2 = 'var(--color-ink-2)'
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <Seg v-model="range" size="md" :options="[{ id: '24h', label: '24 hours' }, { id: '7d', label: '7 days' }, { id: '30d', label: '30 days' }]" />
      <span class="text-[12.5px]" :class="failed ? 'text-bad' : 'text-ink-2'">{{ failed || 'Sampled every minute, kept for 30 days.' }}</span>
    </div>

    <Loaded id="srv-usage-history">
      <template #skeleton>
        <div class="flex flex-col gap-4">
          <section class="sheet p-1.5"><div class="inset grid grid-cols-2 @container lg:grid-cols-4"><div v-for="i in 4" :key="i" class="space-y-2 p-4"><Bone class="h-2.5 w-16" /><Bone class="h-5 w-24" /><Bone class="h-2 w-32" /></div></div></section>
          <div class="grid gap-4 xl:grid-cols-2"><Bone v-for="i in 4" :key="i" class="h-[232px] !rounded-[var(--r-card)]" /></div>
        </div>
      </template>
      <div class="flex flex-col gap-4">
        <section class="sheet p-1.5">
          <div class="inset grid grid-cols-2 lg:grid-cols-4">
            <div v-for="(s, i) in stats" :key="s.label" class="min-w-0 px-4 py-3.5" :class="[i % 2 && 'border-l border-line', i > 1 && 'border-t border-line lg:border-t-0', i === 2 && 'lg:border-l']">
              <div class="truncate text-[12.5px] text-ink-2">{{ s.label }}</div>
              <div class="num mt-0.5 text-[22px] font-semibold leading-tight tracking-[-0.03em]">{{ s.value }}</div>
              <div class="num mt-0.5 text-[12px] leading-[16px] text-ink-2">{{ s.sub }}</div>
            </div>
          </div>
        </section>

        <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Panel title="CPU" body-class="px-3 pb-1.5 pt-3">
            <template #actions><span class="pr-2 text-[12.5px] text-ink-2">of {{ plan.cpu }}%, as a share of your limit</span></template>
            <UsageChart :times="times" :span="span" :max="100" :ticks="quarter(100)" :fmt="(v) => `${v.toFixed(0)}%`" :series="[{ label: 'Average', values: pts.map((p) => p.cpu), color: deep, fill: true }, { label: 'Peak', values: pts.map((p) => p.cpuMax), color: ink2, dash: true }]" />
          </Panel>
          <Panel title="Memory" body-class="px-3 pb-1.5 pt-3">
            <template #actions><span class="pr-2 text-[12.5px] text-ink-2">of {{ plan.memory }} GiB</span></template>
            <UsageChart :times="times" :span="span" :max="memMax" :ticks="quarter(memMax)" :fmt="(v) => `${v.toFixed(1)} GiB`" :tick="(v) => (v ? `${+v.toFixed(1)}G` : '0')" :series="[{ label: 'Used', values: pts.map((p) => p.mem), color: deep, fill: true }]" />
          </Panel>
          <Panel title="Network" body-class="px-3 pb-1.5 pt-3">
            <template #actions>
              <span class="flex items-center gap-3 pr-2 text-[12.5px] text-ink-2">
                <span class="flex items-center gap-1.5"><span class="h-0.5 w-3 rounded-full bg-accent" />In</span>
                <span class="flex items-center gap-1.5"><span class="h-0.5 w-3 rounded-full bg-ink-2" />Out</span>
              </span>
            </template>
            <UsageChart :times="times" :span="span" :max="netMax" :ticks="halves(netMax)" :fmt="rate" :tick="(v) => (!v ? '0' : v >= 1000 ? `${+(v / 1024).toFixed(1)}M` : `${v}K`)" :series="[{ label: 'In', values: pts.map((p) => p.rx), color: accent }, { label: 'Out', values: pts.map((p) => p.tx), color: ink2 }]" />
          </Panel>
          <Panel title="Disk" body-class="px-3 pb-1.5 pt-3">
            <template #actions><span class="num pr-2 text-[12.5px] text-ink-2">{{ diskNow.toFixed(1) }} of {{ plan.disk }} GiB, {{ diskNow >= diskStart ? 'up' : 'down' }} {{ Math.abs(diskNow - diskStart).toFixed(1) }} GiB</span></template>
            <UsageChart :times="times" :span="span" :max="plan.disk" :ticks="halves(plan.disk)" :fmt="(v) => `${v.toFixed(1)} GiB`" :tick="(v) => (v ? `${+v.toFixed(0)}G` : '0')" :series="[{ label: 'Used', values: pts.map((p) => p.disk), color: deep, fill: true }]" />
          </Panel>
          <Panel v-if="srv.slots" title="Players" body-class="px-3 pb-1.5 pt-3" class="xl:col-span-2">
            <template #actions><span class="num pr-2 text-[12.5px] text-ink-2">Peak {{ peak('players') }} of {{ srv.slots }}, average {{ avg('players').toFixed(1) }}</span></template>
            <UsageChart :times="times" :span="span" :max="srv.slots" :ticks="quarter(srv.slots).map(Math.round)" :fmt="(v) => `${Math.round(v)} online`" :tick="(v) => `${v}`" :series="[{ label: 'Online', values: pts.map((p) => p.players), color: deep, fill: true }]" />
          </Panel>
        </div>

        <p class="flex items-center gap-2 text-[12.5px] text-ink-2">
          <span class="h-3 w-4 rounded-[3px] bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)]" />Shaded parts are times the server was offline.
        </p>
      </div>
    </Loaded>
  </div>
</template>
