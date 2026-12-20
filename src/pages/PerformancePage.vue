<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Ico from '../components/Ico.vue'
import Empty from '../components/ui/Empty.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Select from '../components/ui/Select.vue'
import { current } from '../lib/app/data'
import { properties } from '../lib/data'
import { chunks, entities, modCost, pluginCost, profile, readNow, tickHistory, tipsFor, type Hotspot, type Reading, type Tip } from '../lib/mcextra'
import { state } from '../lib/mock'
import { go } from '../lib/nav'
import { toast } from '../lib/toast'

const loader = computed(() => current().loader)
const proxy = computed(() => ['velocity', 'bungeecord', 'waterfall'].includes(loader.value))
const bedrock = computed(() => loader.value === 'bedrock')
const modded = computed(() => ['neoforge', 'forge', 'fabric', 'quilt'].includes(loader.value))
const running = computed(() => state.power === 'running')

const metric = ref<'mspt' | 'tps' | 'players'>('mspt')
const range = ref<'24h' | '7d'>('24h')
const points = computed(() => tickHistory(current().id, range.value, modded.value))

const summary = computed(() => {
  const p = points.value
  const avg = p.reduce((s, x) => s + x.mspt, 0) / p.length
  const worst = Math.max(...p.map((x) => x.msptMax))
  const slow = p.filter((x) => x.mspt > 50).length
  const spikes = p.filter((x) => x.msptMax > 50).length
  const tpsMin = Math.min(...p.map((x) => x.tpsMin))
  return { avg, worst, slow, spikes, tpsMin, peak: Math.max(...p.map((x) => x.players)) }
})

const reading = ref<Reading | null>(null)
const checking = ref(false)
function check() {
  if (checking.value || !running.value) return
  checking.value = true
  setTimeout(() => {
    reading.value = readNow(modded.value, state.online.length || current().players)
    checking.value = false
  }, 700)
}

const now = computed(() => {
  const r = reading.value
  const last = points.value.at(-1)!
  return r ? { tps: r.tps[0], tps5: r.tps[1], tps15: r.tps[2], mspt: r.mspt.avg, max: r.mspt.max, players: r.players } : { tps: last.tps, tps5: last.tps, tps15: last.tps, mspt: last.mspt, max: last.msptMax, players: last.players }
})

const health = computed(() => {
  const s = summary.value
  const span = range.value === '24h' ? 'in the last 24 hours' : 'in the last 7 days'
  if (!running.value) return { ok: true, off: true, text: 'The server is off. These numbers are from when it last ran.' }
  if (s.slow > 0) return { ok: false, text: `The server fell behind ${s.slow} time${s.slow > 1 ? 's' : ''} ${span}. Players feel that as rubber-banding and slow mobs.` }
  if (s.spikes > 2) return { ok: true, text: `Running well, with ${s.spikes} short spikes ${span}. Ticks take ${s.avg.toFixed(0)} ms on average.` }
  return { ok: true, text: `Running smoothly. Ticks take ${s.avg.toFixed(0)} ms on average, well under the 50 ms limit.` }
})

const scale = computed(() => {
  if (metric.value === 'tps') return 20
  if (metric.value === 'players') return Math.max(5, Math.ceil(summary.value.peak / 5) * 5)
  return Math.max(60, Math.ceil(summary.value.worst / 20) * 20)
})
const axis = computed(() => {
  const m = scale.value
  const unit = metric.value === 'mspt' ? ' ms' : ''
  return [m, m / 2, 0].map((v) => `${Math.round(v)}${unit}`)
})

function bar(i: number) {
  const p = points.value[i]!
  const m = scale.value
  if (metric.value === 'tps') {
    const tone = p.tps >= 19.5 ? 'bg-accent' : p.tps >= 17 ? 'bg-warn' : 'bg-bad'
    return { h: (p.tps / m) * 100, cap: 0, tone }
  }
  if (metric.value === 'players') return { h: (p.players / m) * 100, cap: 0, tone: 'bg-accent' }
  const tone = p.mspt > 50 ? 'bg-bad' : p.mspt > 40 ? 'bg-warn' : 'bg-accent'
  return { h: (p.mspt / m) * 100, cap: (Math.min(p.msptMax, m) / m) * 100, tone }
}

const bars = computed(() => points.value.map((_, i) => bar(i)))

const hover = ref<number | null>(null)
const plot = ref<HTMLElement>()
function onMove(e: PointerEvent) {
  const el = plot.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const n = points.value.length
  hover.value = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))
}
const tip = computed(() => {
  if (hover.value === null) return null
  const p = points.value[hover.value]
  if (!p) return null
  const d = new Date(p.t)
  const when = range.value === '24h' ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })
  return { p, when, left: ((hover.value + 0.5) / points.value.length) * 100 }
})
const labels = computed(() => {
  const p = points.value
  const f = (t: number) => (range.value === '24h' ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : new Date(t).toLocaleDateString([], { weekday: 'short' }))
  return [f(p[0]!.t), f(p[Math.floor(p.length / 2)]!.t), 'Now']
})
const budget = computed(() => (50 / scale.value) * 100)

const where = ref<'chunks' | 'entities' | 'addons'>('chunks')
const addonCost = computed(() => (modded.value ? modCost : pluginCost))
const whereMax = computed(() => Math.max(...(where.value === 'chunks' ? chunks : where.value === 'entities' ? entities : addonCost.value).map((x) => x.ms)))
const copied = ref<string | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | undefined
function copy(text: string, key: string) {
  copied.value = key
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => (copied.value = null), 1500)
  navigator.clipboard?.writeText(text).catch(() => (copied.value = null))
}

const spark = ref<'idle' | 'installing' | 'ready'>(loader.value === 'fabric' ? 'idle' : 'ready')
const length = ref(60)
const left = ref(0)
const result = ref<{ id: string; hot: Hotspot[]; length: number } | null>(null)
let timer: ReturnType<typeof setInterval> | undefined
function installSpark() {
  if (spark.value !== 'idle') return
  spark.value = 'installing'
  setTimeout(() => {
    spark.value = 'ready'
    toast({ title: 'spark installed', body: 'It loads with the next restart' })
  }, 1200)
}
function runProfiler() {
  if (left.value || !running.value) return
  result.value = null
  left.value = length.value
  timer = setInterval(() => {
    left.value = Math.max(0, left.value - 2)
    if (!left.value) {
      clearInterval(timer)
      result.value = { ...profile(modded.value), length: length.value }
    }
  }, 100)
}
function stopProfiler() {
  clearInterval(timer)
  left.value = 0
}
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(copyTimer)
})
const lengthText = (s: number) => (s < 60 ? `${s} seconds` : `${s / 60} minute${s > 60 ? 's' : ''}`)

const tips = ref<Tip[]>(tipsFor(modded.value))
const busyTip = ref<string | null>(null)
function act(t: Tip) {
  if (busyTip.value || t.done) return
  if (t.id === 'pregen') {
    copy('chunky radius 3000\nchunky start', 'pregen')
    return
  }
  busyTip.value = t.id
  setTimeout(() => {
    busyTip.value = null
    t.done = true
    if (t.id === 'sim') {
      const p = properties.find((x) => x.key === 'simulation-distance')
      if (p) p.value = '6'
      toast({ title: 'Simulation distance set to 6', body: 'Restart the server to use it', action: { label: 'Settings', run: () => go('Settings', 'General') } })
    } else if (t.id === 'aikar') toast({ title: "Aikar's flags turned on", body: 'They are used from the next start' })
    else toast({ title: 'Saved to paper-world-defaults.yml', body: 'Restart the server to use it' })
  }, 600)
}
</script>

<template>
  <div v-if="proxy || bedrock" class="sheet">
    <Empty
      :title="proxy ? 'A proxy has no ticks to measure' : 'Bedrock servers do not report tick times'"
      :body="proxy ? 'Velocity only passes players along to your other servers. Open one of those to see how it is running.' : 'Use Overview to watch CPU and memory instead.'"
    >
      <button class="btn btn-quiet" @click="go('Overview')">Open Overview</button>
    </Empty>
  </div>

  <div v-else class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
    <div class="flex min-w-0 flex-col gap-4">
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Tick health</h2>
          <Seg
            v-model="metric"
            :options="[
              { id: 'mspt', label: 'Tick time' },
              { id: 'tps', label: 'TPS' },
              { id: 'players', label: 'Players' },
            ]"
          />
        </template>
        <template #actions>
          <Seg
            v-model="range"
            :options="[
              { id: '24h', label: '24 hours' },
              { id: '7d', label: '7 days' },
            ]"
          />
        </template>

        <div class="flex items-start gap-2.5 border-b border-line px-4 py-3">
          <Ico :name="health.off ? 'info' : health.ok ? 'check' : 'warning'" class="mt-[2px] text-[15px]" :class="health.off ? 'text-ink-2' : health.ok ? 'text-good' : 'text-warn'" />
          <p class="min-w-0 flex-1 text-[13px] leading-[20px] text-pretty">{{ health.text }}</p>
        </div>

        <div class="grid grid-cols-2 border-b border-line sm:grid-cols-4">
          <div class="px-4 py-3">
            <div class="text-[12.5px] text-ink-2">TPS</div>
            <div class="num mt-0.5 font-mono text-[20px] tracking-[-0.02em]">{{ now.tps.toFixed(2) }}</div>
            <div class="truncate text-[12px] text-ink-2" :title="`5 min ${now.tps5.toFixed(2)}, 15 min ${now.tps15.toFixed(2)}`">20 is perfect</div>
          </div>
          <div class="border-l border-line px-4 py-3">
            <div class="text-[12.5px] text-ink-2">Tick time</div>
            <div class="num mt-0.5 font-mono text-[20px] tracking-[-0.02em]" :class="now.mspt > 50 ? 'text-bad' : now.mspt > 40 ? 'text-warn' : ''">{{ now.mspt.toFixed(1) }} ms</div>
            <div class="truncate text-[12px] text-ink-2">The limit is 50 ms</div>
          </div>
          <div class="border-t border-line px-4 py-3 sm:border-l sm:border-t-0">
            <div class="text-[12.5px] text-ink-2">Slowest tick</div>
            <div class="num mt-0.5 font-mono text-[20px] tracking-[-0.02em]">{{ now.max.toFixed(0) }} ms</div>
            <div class="truncate text-[12px] text-ink-2">{{ reading ? 'Last minute' : 'Last 15 minutes' }}</div>
          </div>
          <div class="border-l border-t border-line px-4 py-3 sm:border-t-0">
            <div class="text-[12.5px] text-ink-2">Players</div>
            <div class="num mt-0.5 font-mono text-[20px] tracking-[-0.02em]">{{ now.players }}</div>
            <div class="truncate text-[12px] text-ink-2">Most at once: {{ summary.peak }}</div>
          </div>
        </div>

        <div class="px-4 pb-3 pt-4">
          <div class="flex gap-3">
            <div class="flex h-[168px] w-12 shrink-0 flex-col justify-between text-right font-mono text-[11px] leading-none text-ink-2">
              <span v-for="a in axis" :key="a">{{ a }}</span>
            </div>
            <div ref="plot" class="relative h-[168px] min-w-0 flex-1 touch-none" @pointermove="onMove" @pointerdown="onMove" @pointerleave="hover = null">
              <div class="pointer-events-none absolute inset-x-0 top-0 h-px bg-line" />
              <div class="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-line" />
              <div class="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-line" />
              <div v-if="metric === 'mspt'" class="limit pointer-events-none absolute inset-x-0 z-[1] h-0" :style="{ bottom: `${budget}%` }">
                <span class="absolute -top-[15px] right-0 bg-ground pl-1.5 text-[11px] leading-[13px] text-bad">50 ms limit</span>
              </div>
              <div class="absolute inset-0 flex items-end" :class="range === '24h' ? 'gap-[2px]' : 'gap-px'">
                <div v-for="(b, i) in bars" :key="i" class="relative h-full min-w-0 flex-1">
                  <span v-if="b.cap" class="absolute inset-x-0 bottom-0 rounded-[1.5px] bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)]" :style="{ height: `${b.cap}%` }" />
                  <span class="absolute inset-x-0 bottom-0 rounded-[1.5px]" :class="[b.tone, hover !== null && hover !== i && 'opacity-55']" :style="{ height: `${b.h}%` }" />
                </div>
              </div>
              <div v-if="tip" class="pointer-events-none absolute -top-2 z-[2] w-max -translate-y-full rounded-[8px] bg-ground px-2.5 py-1.5 text-[12px] leading-[17px] shadow-[0_0_0_1px_var(--color-line),0_4px_12px_-4px_rgb(23_23_23/0.16)]" :style="{ left: `clamp(0px, calc(${tip.left}% - 70px), calc(100% - 140px))` }">
                <div class="font-medium">{{ tip.when }}</div>
                <div class="num font-mono text-ink-2">{{ tip.p.mspt }} ms · slowest {{ tip.p.msptMax.toFixed(0) }} ms</div>
                <div class="num font-mono text-ink-2">{{ tip.p.tps.toFixed(2) }} TPS · {{ tip.p.players }} on</div>
              </div>
            </div>
          </div>
          <div class="mt-2 flex justify-between pl-[60px] text-[11.5px] text-ink-2">
            <span v-for="l in labels" :key="l">{{ l }}</span>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
          <span class="min-w-0 flex-1 text-[12.5px] text-ink-2">{{ !running ? 'Start the server to check it now' : reading ? `Checked at ${new Date(reading.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Saved every 5 minutes' }}</span>
          <button class="btn btn-quiet h-8" :disabled="checking || !running" @click="check">
            <Ico name="restart" class="text-[14px]" :class="checking && 'animate-spin'" />{{ checking ? 'Checking…' : 'Check now' }}
          </button>
        </div>
      </Panel>

      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Where the time goes</h2>
        </template>
        <template #actions>
          <Seg
            v-model="where"
            :options="[
              { id: 'chunks', label: 'Chunks' },
              { id: 'entities', label: 'Entities' },
              { id: 'addons', label: modded ? 'Mods' : 'Plugins' },
            ]"
          />
        </template>
        <div class="divide-y divide-line">
          <template v-if="where === 'chunks'">
            <div v-for="c in chunks" :key="`${c.world}${c.x}${c.z}`" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
              <span class="min-w-0">
                <button class="copyable flex max-w-full items-center gap-1.5 text-left text-[13px] font-medium" :title="'Copy a teleport command'" @click="copy(`/execute in minecraft:${c.world === 'world_nether' ? 'the_nether' : 'overworld'} run tp @s ${c.x * 16 + 8} ~ ${c.z * 16 + 8}`, `${c.x},${c.z}`)">
                  <span class="truncate">{{ c.world }} <span class="num font-mono text-[12.5px] font-normal">{{ c.x }}, {{ c.z }}</span></span>
                  <Ico :name="copied === `${c.x},${c.z}` ? 'check' : 'copy'" class="shrink-0 text-[13px] text-ink-2" />
                </button>
                <span class="block truncate text-[12.5px] text-ink-2">{{ c.what }} · {{ c.entities }} entities</span>
              </span>
              <span class="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full well-fill sm:col-span-1 sm:row-start-auto">
                <span class="block h-full rounded-full bg-accent" :style="{ width: `${(c.ms / whereMax) * 100}%` }" />
              </span>
              <span class="num row-start-1 w-14 text-right font-mono text-[12.5px] sm:row-start-auto" :class="c.ms > 4 ? 'text-warn' : ''" style="grid-column-end: -1">{{ c.ms.toFixed(1) }} ms</span>
            </div>
          </template>
          <template v-else>
            <div v-for="x in where === 'entities' ? entities : addonCost" :key="x.name" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
              <span class="min-w-0">
                <span class="block truncate text-[13px] font-medium">{{ x.name }}<span v-if="x.count" class="num font-normal text-ink-2"> × {{ x.count.toLocaleString() }}</span></span>
                <span v-if="x.note" class="block truncate text-[12.5px] text-ink-2">{{ x.note }}</span>
              </span>
              <span class="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full well-fill sm:col-span-1 sm:row-start-auto">
                <span class="block h-full rounded-full bg-accent" :style="{ width: `${(x.ms / whereMax) * 100}%` }" />
              </span>
              <span class="num row-start-1 w-14 text-right font-mono text-[12.5px] sm:row-start-auto" :class="x.ms > 4 ? 'text-warn' : ''" style="grid-column-end: -1">{{ x.ms.toFixed(1) }} ms</span>
            </div>
          </template>
        </div>
        <p class="border-t border-line px-4 py-3 text-[12.5px] text-ink-2">Time used each tick, from the last profiler run. {{ where === 'chunks' ? 'Click a chunk to copy a command that takes you there.' : '' }}</p>
      </Panel>
    </div>

    <div class="flex min-w-0 flex-col gap-4">
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Profiler</h2>
          <span class="text-[12.5px] text-ink-2">Made with spark</span>
        </template>

        <div v-if="spark !== 'ready'" class="px-4 py-3.5">
          <p class="text-[13px] leading-[20px] text-pretty">spark records what the server spends each tick on. Fabric servers need it added as a mod first.</p>
        </div>
        <div v-else-if="left" class="px-4 py-3.5">
          <div class="flex items-center justify-between text-[13px]">
            <span>Recording</span>
            <span class="num font-mono text-[12.5px] text-ink-2">{{ left }} s left</span>
          </div>
          <div class="mt-2 h-1.5 overflow-hidden rounded-full well-fill">
            <span class="block h-full rounded-full bg-accent transition-[width] duration-100 ease-linear" :style="{ width: `${(1 - left / length) * 100}%` }" />
          </div>
          <p class="mt-2.5 text-[12.5px] leading-[19px] text-ink-2">Keep playing as normal. The profile is most useful while the lag is happening.</p>
        </div>
        <div v-else-if="result" class="px-4 py-3.5">
          <p class="text-[13px] font-medium">What took the most time over {{ lengthText(result.length) }}</p>
          <ul class="mt-3 grid gap-3">
            <li v-for="h in result.hot" :key="h.name">
              <div class="flex items-baseline gap-3 text-[13px]">
                <span class="min-w-0 flex-1 truncate">{{ h.name }} <span class="text-[12.5px] text-ink-2">· {{ h.source }}</span></span>
                <span class="num font-mono text-[12.5px]">{{ h.pct.toFixed(1) }}%</span>
              </div>
              <div class="mt-1.5 h-1.5 overflow-hidden rounded-full well-fill">
                <span class="block h-full rounded-full bg-accent" :style="{ width: `${h.pct}%` }" />
              </div>
            </li>
          </ul>
        </div>
        <div v-else class="grid gap-3 px-4 py-3.5">
          <p class="text-[13px] leading-[20px] text-pretty">Records what the server spends each tick on, then shows you the slowest parts. Run it while the server feels laggy.</p>
          <div>
            <div class="mb-1.5 text-[12.5px] font-medium">How long</div>
            <Select
              v-model="length"
              :options="[
                { value: 30, label: '30 seconds' },
                { value: 60, label: '1 minute', hint: 'Good for most lag' },
                { value: 300, label: '5 minutes', hint: 'For lag that comes and goes' },
              ]"
            />
          </div>
        </div>

        <div class="flex items-center gap-2 border-t border-line px-4 py-3">
          <template v-if="spark !== 'ready'">
            <button class="btn btn-primary ml-auto h-8" :disabled="spark === 'installing'" @click="installSpark"><Ico name="download" class="text-[14px]" />{{ spark === 'installing' ? 'Installing…' : 'Install spark' }}</button>
          </template>
          <template v-else-if="left">
            <button class="btn btn-quiet ml-auto h-8" @click="stopProfiler"><Ico name="stop" class="text-[14px]" />Stop</button>
          </template>
          <template v-else-if="result">
            <a class="btn btn-quiet h-8" :href="`https://spark.lucko.me/${result.id}`" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Full report</a>
            <button class="btn btn-primary ml-auto h-8" :disabled="!running" @click="runProfiler">Run again</button>
          </template>
          <template v-else>
            <span v-if="!running" class="min-w-0 flex-1 text-[12.5px] text-ink-2">Start the server first</span>
            <button class="btn btn-primary ml-auto h-8" :disabled="!running" @click="runProfiler"><Ico name="play" class="text-[14px]" />Run profiler</button>
          </template>
        </div>
      </Panel>

      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Suggestions</h2>
        </template>
        <ul class="divide-y divide-line">
          <li v-for="t in tips" :key="t.id" class="flex gap-3 px-4 py-3.5">
            <Ico :name="t.done ? 'check' : t.icon" class="mt-[2px] shrink-0 text-[15px]" :class="t.done ? 'text-good' : t.icon === 'warning' ? 'text-warn' : 'text-accent'" />
            <div class="min-w-0 flex-1">
              <p class="text-[13px] font-medium text-balance">{{ t.title }}</p>
              <p class="mt-0.5 text-[12.5px] leading-[19px] text-ink-2 text-pretty">{{ t.body }}</p>
              <button v-if="t.action && !t.done" class="btn btn-quiet mt-2.5 h-8" :disabled="busyTip === t.id" @click="act(t)">
                <Ico v-if="t.id === 'pregen'" :name="copied === 'pregen' ? 'check' : 'copy'" class="text-[14px]" />{{ t.id === 'pregen' && copied === 'pregen' ? 'Copied' : busyTip === t.id ? 'Saving…' : t.action }}
              </button>
              <p v-else-if="t.done" class="mt-1.5 text-[12.5px] text-good">Done. Restart to use it.</p>
            </div>
          </li>
        </ul>
      </Panel>
    </div>
  </div>
</template>

<style scoped>
.limit {
  border-top: 1px dashed color-mix(in srgb, var(--color-bad) 70%, transparent);
}
</style>
