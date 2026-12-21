<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import UsageChart from '../../../components/cross/UsageChart.vue'
import Bone from '../../../components/skel/Bone.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Stats from '../../../shell/admin/ui/Stats.vue'
import Meter from '../../../shell/ui/Meter.vue'
import { ago } from '../../../lib/app/data'
import { go } from '../../../lib/app/route'
import { canAdmin, type ApiNodeDetail } from '../../../lib/api/admin'
import { canDo, nodesApi } from '../../../lib/api/admin-nodes'
import { useAudit } from '../../../lib/api/admin-audit'
import { message } from '../../../lib/api/client'
import { abilities } from '../../../lib/admin/node-features'
import { awayTimes, fillHistory, lasted, spanOf, type Filled, type HistoryRange } from '../../../lib/admin/node-history'
import { size } from '../../../lib/admin/server-form'
import { auditIcon } from '../../../lib/admin/ui'

const props = defineProps<{ node: ApiNodeDetail }>()
const n = computed(() => props.node)
const host = computed(() => n.value.host ?? null)
const pct = (used: number, total: number) => (total > 0 ? Math.round((used / total) * 100) : 0)
const given = (used: number, total: number, over: number) => `${size(used)} of ${size(total)}${over === -1 ? ', no limit' : over ? `, up to ${size(total * (1 + over / 100))}` : ''}`

const stats = computed(() => {
  const h = host.value
  return [
    { k: 'Processor', v: h?.cpu?.usedPct == null ? 'Not known' : `${Math.round(h.cpu.usedPct)}%`, sub: h?.cpu?.threads ? `of ${h.cpu.threads} threads` : '' },
    { k: 'Memory', v: h?.memory ? size(h.memory.usedMiB) : 'Not known', sub: h?.memory ? `of ${size(h.memory.totalMiB)}` : '' },
    { k: 'Disk', v: h?.disk ? size(h.disk.usedMiB) : 'Not known', sub: h?.disk ? `of ${size(h.disk.totalMiB)}` : '' },
    { k: 'Load', v: h?.load.length ? h.load[0]!.toFixed(2) : 'Not known', sub: h?.load.length === 3 ? `then ${h.load[1]!.toFixed(2)}, ${h.load[2]!.toFixed(2)}` : '' },
  ]
})

const range = ref<HistoryRange>('24h')
const points = ref<Filled[]>([])
const step = ref(60)
const loading = ref(true)
const error = ref('')
let turn = 0
async function load(quiet = false) {
  const mine = ++turn
  if (!quiet) loading.value = true
  try {
    const r = await nodesApi.history(n.value.id, range.value)
    if (mine !== turn) return
    step.value = r.stepSecs
    points.value = fillHistory(r.points, r.stepSecs, range.value, Date.now())
    error.value = ''
  } catch (e) {
    if (mine === turn && !quiet) error.value = message(e)
  } finally {
    if (mine === turn) loading.value = false
  }
}
watch(range, () => load(), { immediate: true })
const timer = setInterval(() => document.visibilityState === 'visible' && load(true), 60_000)
onBeforeUnmount(() => clearInterval(timer))

const share = (a: number | null, b: number | null) => (a === null || !b ? null : Math.min(100, (a / b) * 100))
const series = computed(() => [
  { label: 'Processor', color: 'var(--color-accent)', fill: true, values: points.value.map((p) => p.cpuPct) },
  { label: 'Memory', color: 'var(--color-good)', values: points.value.map((p) => share(p.memMiB, p.memTotalMiB)) },
  { label: 'Disk', color: 'var(--color-warn)', values: points.value.map((p) => share(p.diskMiB, p.diskTotalMiB)) },
])
const enough = computed(() => points.value.filter((p) => p.running !== null).length > 1)
const away = computed(() => awayTimes(points.value, step.value, n.value.offlineSince ?? null))
const when = (t: number) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
const span: Record<HistoryRange, string> = { '1h': 'the last hour', '24h': 'the last 24 hours', '7d': 'the last 7 days', '14d': 'the last 14 days' }

const hardware = computed(() => {
  const h = host.value
  const up = h?.uptimeSecs
  return [
    ['Processor', h?.cpu?.model],
    ['Threads', h?.cpu?.threads ?? n.value.cpuThreads],
    ['Memory', h?.memory && size(h.memory.totalMiB)],
    ['Swap', h?.swap && (h.swap.totalMiB ? `${size(h.swap.usedMiB)} of ${size(h.swap.totalMiB)} used` : 'None')],
    ['Disk', h?.disk && size(h.disk.totalMiB)],
    ['System', [h?.os, h?.arch].filter(Boolean).join(', ')],
    ['Kernel', h?.kernel],
    ['Containers', h?.runtime?.name && [h.runtime.name, h.runtime.version].filter(Boolean).join(' ')],
    ['Running for', up == null ? null : lasted(up * 1000)],
    ['Daemon', n.value.version && `imperiumd ${n.value.version}`],
  ].map(([k, v]) => ({ k: String(k), v: v ? String(v) : 'Not known' }))
})
const can = computed(() => abilities.map((a) => ({ ...a, yes: canDo(n.value, a.id) })).sort((a, b) => Number(a.yes) - Number(b.yes)))
const missing = computed(() => can.value.filter((a) => !a.yes).length)

const { items, error: auditError, again } = useAudit(() => ({ action: 'nodes', target: n.value.name, limit: 20 }))
const events = computed(() => items.value.slice(0, 6))
const minutes = (at: Date) => Math.max(0, Math.round((Date.now() - at.getTime()) / 60_000))
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <section class="sheet overflow-hidden"><Stats :items="stats" /></section>

    <Panel flush>
      <template #head><h2 class="h2">Use over time</h2></template>
      <template #actions><Seg v-model="range" :options="[{ id: '1h', label: '1 hour' }, { id: '24h', label: '24 hours' }, { id: '7d', label: '7 days' }, { id: '14d', label: '14 days' }]" /></template>
      <div class="px-4 pb-4 pt-4">
        <Bone v-if="loading" class="h-[168px] w-full" />
        <div v-else-if="error" class="flex h-[168px] flex-col items-center justify-center gap-3 text-[13px] text-ink-2"><span>{{ error }}</span><button class="btn btn-quiet h-8" @click="load()"><Ico name="restart" class="text-[14px]" />Try again</button></div>
        <div v-else-if="!enough" class="flex h-[168px] items-center justify-center px-6 text-center text-[13px] leading-[19px] text-ink-2">{{ host ? `Not enough samples in ${span[range]} yet. The panel takes one every minute.` : 'This node does not say how busy its machine is. Update its daemon to see it.' }}</div>
        <template v-else>
          <div class="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-ink-2"><span v-for="s in series" :key="s.label" class="flex items-center gap-2"><span class="size-2 rounded-[2px]" :style="{ background: s.color }" />{{ s.label }}</span></div>
          <UsageChart :times="points.map((p) => p.t)" :series="series" :max="100" :ticks="[0, 50, 100]" :fmt="(v: number) => `${Math.round(v)}%`" :span="spanOf[range]" />
        </template>
      </div>
      <div v-if="!loading && !error && (enough || away.length)" class="border-t border-line">
        <p v-if="!away.length" class="flex items-center gap-2 px-4 py-3 text-[13px]"><Ico name="check" class="text-[14px] text-good" />The panel reached it all through {{ span[range] }}.</p>
        <template v-else>
          <p class="px-4 pb-1 pt-3 text-[13px] font-medium">Times without an answer in {{ span[range] }}</p>
          <ul class="pb-2">
            <li v-for="a in away.slice(0, 8)" :key="a.from" class="num flex items-baseline justify-between gap-4 px-4 py-1.5 text-[12.5px]"><span class="text-ink-2">{{ when(a.from) }}</span><span>{{ a.to ? lasted(a.to - a.from) : 'Until now' }}</span></li>
          </ul>
          <p v-if="away.length > 8" class="px-4 pb-3 text-[12.5px] text-ink-2">And {{ away.length - 8 }} more.</p>
        </template>
      </div>
      <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">Admins get a notification when it has not answered for 5 minutes, and when it is back. Not while it is in maintenance.</span></template>
    </Panel>

    <Panel flush>
      <template #head><h2 class="h2">Handed out to servers</h2></template>
      <div class="grid gap-5 px-4 py-4 sm:grid-cols-3">
        <div><div class="mb-2 flex items-baseline justify-between gap-2 text-[12.5px]"><span class="text-ink-2">Memory</span><span class="num truncate font-medium">{{ given(n.used.memoryMiB, n.memoryMiB, n.memoryOver) }}</span></div><Meter :value="pct(n.used.memoryMiB, n.memoryMiB)" /></div>
        <div><div class="mb-2 flex items-baseline justify-between gap-2 text-[12.5px]"><span class="text-ink-2">Disk</span><span class="num truncate font-medium">{{ given(n.used.diskMiB, n.diskMiB, n.diskOver) }}</span></div><Meter :value="pct(n.used.diskMiB, n.diskMiB)" /></div>
        <div><div class="mb-2 flex items-baseline justify-between gap-2 text-[12.5px]"><span class="text-ink-2">Ports</span><span class="num truncate font-medium">{{ n.allocations.used }} of {{ n.allocations.total }}</span></div><Meter :value="pct(n.allocations.used, n.allocations.total)" /></div>
      </div>
      <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">These are the limits of its servers added up, not what they use. Servers without a limit count as 0.</span></template>
    </Panel>

    <div class="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
      <Panel title="Machine" flush class="h-max">
        <dl class="divide-y divide-line text-[13px]">
          <div v-for="x in hardware" :key="x.k" class="flex min-h-10 items-center gap-4 px-4 py-2"><dt class="w-24 shrink-0 text-ink-2">{{ x.k }}</dt><dd class="num min-w-0 flex-1 break-words">{{ x.v }}</dd></div>
        </dl>
      </Panel>
      <Panel flush class="h-max">
        <template #head><h2 class="h2">What it can do</h2><span v-if="n.features?.length && missing" class="num text-[12.5px] text-ink-2">{{ missing }} missing</span></template>
        <p v-if="!n.features?.length" class="px-4 py-4 text-[13px] leading-[19px] text-ink-2">{{ n.linked ? 'The node has not told the panel yet. It asks once a minute.' : 'Known once it connects.' }}</p>
        <ul v-else class="divide-y divide-line">
          <li v-for="a in can" :key="a.id" class="flex items-start gap-3 px-4 py-2.5">
            <Ico :name="a.yes ? 'check' : 'close'" class="mt-[3px] text-[14px]" :class="a.yes ? 'text-good' : 'text-warn'" />
            <span class="min-w-0"><span class="block text-[13px]">{{ a.name }}</span><span class="block text-[12.5px] leading-[18px] text-ink-2">{{ a.yes ? a.on : a.off }}</span></span>
          </li>
        </ul>
        <template v-if="n.features?.length && missing" #foot><span class="pl-2 text-[12px] text-ink-2">A newer daemon can do more.</span><button v-if="canAdmin('admin')" class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink ml-auto" @click="go('admin/updates')">Updates<Ico name="right" class="text-[13px]" /></button></template>
      </Panel>
    </div>

    <Panel v-if="canAdmin('admin.audit')" title="Changes by staff" flush>
      <div v-if="auditError" class="flex items-center gap-3 px-4 py-4 text-[13px] text-ink-2"><span class="min-w-0 flex-1">{{ auditError }}</span><button class="btn btn-quiet h-8" @click="again">Try again</button></div>
      <p v-else-if="!events.length" class="px-4 py-4 text-[13px] text-ink-2">Nothing yet.</p>
      <div v-for="a in events" :key="a.id" class="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
        <Ico :name="auditIcon[a.kind]" class="mt-0.5 text-[15px] text-ink-3" />
        <div class="min-w-0 flex-1 text-[13px]">
          <div class="truncate"><span class="font-medium">{{ a.who }}</span> {{ a.text }} {{ a.target }}</div>
          <div v-if="a.changes.length" class="num truncate text-[12px] text-ink-2">{{ a.changes.map((x) => `${x.name}: ${x.to}`).join(', ') }}</div>
        </div>
        <span class="num shrink-0 text-[12px] text-ink-2">{{ ago(minutes(a.at)) }}</span>
      </div>
    </Panel>
  </div>
</template>
