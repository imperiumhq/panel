<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Bone from '../components/skel/Bone.vue'
import Loaded from '../components/skel/Loaded.vue'
import UsageChart from '../components/cross/UsageChart.vue'
import { current } from '../lib/app/data'
import { message } from '../lib/api/client'
import { onBack } from '../lib/api/health'
import { hasPlayers } from '../lib/features'
import { limits } from '../lib/runtime'
import Empty from '../components/ui/Empty.vue'
import Ico from '../components/Ico.vue'
import { livePlan, rangeLabel, usagePoints, type UsagePoint, type UsageRange } from '../lib/api/usage'

const srv = computed(() => current())
const range = ref<UsageRange>('24h')
const fetched = ref<{ key: string; points: UsagePoint[]; step: number } | null>(null)
const failed = ref('')
const at = () => `${srv.value.id}:${range.value}`
async function load() {
  const [id, r, key] = [srv.value.id, range.value, at()]
  failed.value = ''
  try {
    const x = await usagePoints(id, r)
    if (at() === key) fetched.value = { key, ...x }
  } catch (e) {
    if (at() === key) failed.value = message(e)
  }
}
watch(range, load, { immediate: true })
onBack(load)
const timer = setInterval(() => document.visibilityState === 'visible' && load(), 120_000)
onBeforeUnmount(() => clearInterval(timer))
const ready = computed(() => fetched.value?.key === at())
const rangeStep: Record<UsageRange, number> = { '24h': 15 * 60, '7d': 3600, '30d': 6 * 3600 }
const pts = computed(() => (ready.value ? fetched.value!.points : []))
const plan = computed(() => livePlan())
const stepSecs = computed(() => fetched.value?.step ?? rangeStep[range.value])
const times = computed(() => pts.value.map((p) => p.t))
const span = computed(() => (times.value.at(-1) ?? 0) - (times.value[0] ?? 0))

const on = computed(() => pts.value.filter((p) => p.cpu !== null))
const has = (k: 'cpu' | 'mem' | 'players') => on.value.filter((p) => p[k] !== null)
const avg = (k: 'cpu' | 'mem' | 'players') => has(k).reduce((a, p) => a + p[k]!, 0) / Math.max(1, has(k).length)
const peak = (k: 'cpuMax' | 'mem' | 'players') => Math.max(0, ...on.value.map((p) => p[k] ?? 0))

const KB = 1024
const bytes = (b: number) => (b >= KB ** 3 ? `${(b / KB ** 3).toFixed(1)} GiB` : b >= KB ** 2 ? `${(b / KB ** 2).toFixed(0)} MiB` : `${(b / KB).toFixed(0)} KiB`)
const rate = (kbs: number) => (kbs >= 1024 ? `${(kbs / 1024).toFixed(1)} MB/s` : `${Math.round(kbs)} KB/s`)
const total = computed(() => on.value.reduce((a, p) => a + ((p.rx ?? 0) + (p.tx ?? 0)) * KB * stepSecs.value, 0))
const online = computed(() => on.value.length / Math.max(1, pts.value.length))
const offHours = computed(() => ((pts.value.length - on.value.length) * stepSecs.value) / 3600)
const disks = computed(() => pts.value.flatMap((p) => (p.disk === null ? [] : [p.disk])))
const diskNow = computed(() => disks.value.at(-1) ?? 0)
const diskStart = computed(() => disks.value[0] ?? 0)
const diskMax = computed(() => plan.value.disk || Math.max(1, Math.ceil(Math.max(0, ...disks.value) * 1.25)))
const slotMax = computed(() => Math.max(4, Math.ceil(Math.max(limits.slots, peak('players')) / 4) * 4))
const cpuMax = computed(() => (plan.value.cpu ? 100 : Math.max(100, Math.ceil(peak('cpuMax') / 100) * 100)))

const memMax = computed(() => Math.max(1, Math.ceil(plan.value.memory || peak('mem') * 1.25)))
const netMax = computed(() => {
  const m = Math.max(...on.value.map((p) => Math.max(p.rx ?? 0, p.tx ?? 0)), 100)
  const step = m > 2000 ? 1000 : m > 600 ? 250 : 100
  return Math.ceil(m / step) * step
})
const quarter = (m: number) => [0, m / 4, m / 2, (m * 3) / 4, m]
const halves = (m: number) => [0, m / 2, m]

const stats = computed(() => [
  { label: 'CPU', value: `${avg('cpu').toFixed(0)}%`, sub: `Average. Peak ${peak('cpuMax').toFixed(0)}%` },
  { label: 'Memory', value: `${avg('mem').toFixed(1)} GiB`, sub: `Average${plan.value.memory ? ` of ${plan.value.memory} GiB` : ''}. Peak ${peak('mem').toFixed(1)} GiB` },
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
      <span class="text-[12.5px] text-ink-2">{{ failed && ready ? `${failed} These numbers are from before.` : 'Sampled every minute, kept for 30 days.' }}</span>
    </div>

    <Loaded :until="ready || !!failed">
      <template #skeleton>
        <div class="flex flex-col gap-4">
          <section class="sheet p-1.5"><div class="inset grid grid-cols-2 @container lg:grid-cols-4"><div v-for="i in 4" :key="i" class="space-y-2 p-4"><Bone class="h-2.5 w-16" /><Bone class="h-5 w-24" /><Bone class="h-2 w-32" /></div></div></section>
          <div class="grid gap-4 xl:grid-cols-2"><Bone v-for="i in 4" :key="i" class="h-[232px] !rounded-[var(--r-card)]" /></div>
        </div>
      </template>
      <section v-if="!ready || !on.length" class="sheet">
        <Empty :title="ready ? 'No usage recorded yet' : 'The usage did not load'" :body="ready ? 'Numbers show up a few minutes after the server starts for the first time.' : failed">
          <button v-if="!ready" class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button>
        </Empty>
      </section>
      <div v-else class="flex flex-col gap-4">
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
            <template #actions><span class="pr-2 text-[12.5px] text-ink-2">{{ plan.cpu ? `of ${plan.cpu}%, as a share of your limit` : 'no limit' }}</span></template>
            <UsageChart :times="times" :span="span" :max="cpuMax" :ticks="quarter(cpuMax)" :fmt="(v) => `${v.toFixed(0)}%`" :series="[{ label: 'Average', values: pts.map((p) => p.cpu), color: deep, fill: true }, { label: 'Peak', values: pts.map((p) => p.cpuMax), color: ink2, dash: true }]" />
          </Panel>
          <Panel title="Memory" body-class="px-3 pb-1.5 pt-3">
            <template #actions><span class="pr-2 text-[12.5px] text-ink-2">{{ plan.memory ? `of ${plan.memory} GiB` : 'no limit' }}</span></template>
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
            <template #actions><span class="num pr-2 text-[12.5px] text-ink-2">{{ diskNow.toFixed(1) }}{{ plan.disk ? ` of ${plan.disk}` : '' }} GiB, {{ diskNow >= diskStart ? 'up' : 'down' }} {{ Math.abs(diskNow - diskStart).toFixed(1) }} GiB</span></template>
            <UsageChart :times="times" :span="span" :max="diskMax" :ticks="halves(diskMax)" :fmt="(v) => `${v.toFixed(1)} GiB`" :tick="(v) => (v ? `${+v.toFixed(0)}G` : '0')" :series="[{ label: 'Used', values: pts.map((p) => p.disk), color: deep, fill: true }]" />
          </Panel>
          <Panel v-if="hasPlayers(srv.game)" title="Players" body-class="px-3 pb-1.5 pt-3" class="xl:col-span-2">
            <template #actions><span class="num pr-2 text-[12.5px] text-ink-2">{{ has('players').length ? `Peak ${peak('players')}${limits.slots ? ` of ${limits.slots}` : ''}, average ${avg('players').toFixed(1)}` : 'The game did not say how many were on' }}</span></template>
            <UsageChart :times="times" :span="span" :max="slotMax" :ticks="quarter(slotMax)" :fmt="(v) => `${Math.round(v)} online`" :tick="(v) => `${v}`" :series="[{ label: 'Online', values: pts.map((p) => p.players), color: deep, fill: true }]" />
          </Panel>
        </div>

        <p class="flex items-center gap-2 text-[12.5px] text-ink-2">
          <span class="h-3 w-4 rounded-[3px] bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)]" />Shaded parts are times the server was offline.
        </p>
      </div>
    </Loaded>
  </div>
</template>
