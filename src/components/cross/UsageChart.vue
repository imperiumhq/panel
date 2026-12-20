<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

type Series = { values: (number | null)[]; color: string; dash?: boolean; fill?: boolean; label: string }

const props = withDefaults(defineProps<{ times: number[]; series: Series[]; max: number; ticks: number[]; fmt: (v: number) => string; tick?: (v: number) => string; h?: number; span: number }>(), { h: 168 })

const wrap = ref<HTMLDivElement>()
const w = ref(600)
const hover = ref<number | null>(null)
let ro: ResizeObserver | undefined
onMounted(() => {
  ro = new ResizeObserver(([e]) => (w.value = Math.max(240, Math.floor(e.contentRect.width))))
  ro.observe(wrap.value!)
})
onBeforeUnmount(() => ro?.disconnect())

const pad = { l: 44, r: 8, t: 10, b: 24 }
const plotW = computed(() => w.value - pad.l - pad.r)
const plotH = computed(() => props.h - pad.t - pad.b)
const n = computed(() => props.times.length)
const x = (i: number) => pad.l + (i / Math.max(1, n.value - 1)) * plotW.value
const y = (v: number) => pad.t + plotH.value - (Math.min(v, props.max) / props.max) * plotH.value

function runs(vals: (number | null)[]) {
  const out: [number, number][][] = []
  let cur: [number, number][] = []
  vals.forEach((v, i) => {
    if (v === null) {
      if (cur.length) out.push(cur)
      cur = []
    } else cur.push([x(i), y(v)])
  })
  if (cur.length) out.push(cur)
  return out
}

function line(pts: [number, number][]) {
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const cx = (x0 + x1) / 2
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
  }
  return d
}

const paths = computed(() =>
  props.series.map((s) => {
    const r = runs(s.values)
    const base = pad.t + plotH.value
    return {
      ...s,
      line: r.map(line).join(' '),
      area: s.fill ? r.filter((p) => p.length > 1).map((p) => `${line(p)} L${p.at(-1)![0]},${base} L${p[0][0]},${base} Z`).join(' ') : '',
    }
  }),
)

const gaps = computed(() => {
  const vals = props.series[0]?.values ?? []
  const out: { x: number; w: number }[] = []
  let start = -1
  vals.forEach((v, i) => {
    if (v === null && start < 0) start = i
    if ((v !== null || i === vals.length - 1) && start >= 0) {
      const end = v === null ? i : i - 1
      const a = x(Math.max(0, start - 0.5))
      const b = x(Math.min(n.value - 1, end + 0.5))
      out.push({ x: a, w: Math.max(2, b - a) })
      start = -1
    }
  })
  return out
})

const labels = computed(() => {
  const count = w.value < 420 ? 3 : 6
  return Array.from({ length: count + 1 }, (_, i) => {
    const idx = Math.round((i / count) * (n.value - 1))
    const t = props.times[idx]
    const d = new Date(t)
    const text = props.span <= 86400e3 ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    return { x: x(idx), text, anchor: i === 0 ? 'start' : i === count ? 'end' : 'middle' }
  })
})

function move(e: PointerEvent) {
  const r = wrap.value!.getBoundingClientRect()
  const px = e.clientX - r.left
  if (px < pad.l - 4 || px > w.value - pad.r + 4) return void (hover.value = null)
  hover.value = Math.max(0, Math.min(n.value - 1, Math.round(((px - pad.l) / plotW.value) * (n.value - 1))))
}

const tip = computed(() => {
  const i = hover.value
  if (i === null) return null
  const t = new Date(props.times[i])
  const when = props.span <= 86400e3 ? t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : t.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const px = x(i)
  return { x: px, flip: px > w.value - 180, when, rows: props.series.map((s) => ({ label: s.label, color: s.color, v: s.values[i] })) }
})
</script>

<template>
  <div ref="wrap" class="relative select-none" @pointermove="move" @pointerleave="hover = null">
    <svg :width="w" :height="h" class="block overflow-visible">
      <g v-for="t in ticks" :key="t">
        <line :x1="pad.l" :x2="w - pad.r" :y1="Math.round(y(t)) + 0.5" :y2="Math.round(y(t)) + 0.5" stroke="var(--color-line)" :stroke-dasharray="t === 0 ? undefined : '2 3'" />
        <text :x="pad.l - 8" :y="y(t)" text-anchor="end" dominant-baseline="middle" class="fill-ink-2 font-mono text-[10.5px]">{{ (tick ?? fmt)(t) }}</text>
      </g>
      <rect v-for="(g, i) in gaps" :key="i" :x="g.x" :y="pad.t" :width="g.w" :height="plotH" class="fill-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" />
      <template v-for="p in paths" :key="p.label">
        <path v-if="p.area" :d="p.area" :fill="p.color" fill-opacity="0.1" />
        <path :d="p.line" fill="none" :stroke="p.color" stroke-width="1.6" stroke-linejoin="round" :stroke-dasharray="p.dash ? '3 3' : undefined" />
      </template>
      <text v-for="(l, i) in labels" :key="i" :x="l.x" :y="h - 6" :text-anchor="l.anchor" class="fill-ink-2 font-mono text-[10.5px]">{{ l.text }}</text>
      <template v-if="tip">
        <line :x1="Math.round(tip.x) + 0.5" :x2="Math.round(tip.x) + 0.5" :y1="pad.t" :y2="pad.t + plotH" stroke="var(--color-ink)" stroke-opacity="0.3" />
        <template v-for="r in tip.rows" :key="r.label">
          <circle v-if="r.v !== null" :cx="tip.x" :cy="y(r.v)" r="3.5" fill="var(--color-ground)" :stroke="r.color" stroke-width="2" />
        </template>
      </template>
    </svg>
    <div
      v-if="tip"
      class="pointer-events-none absolute top-1 z-10 w-[164px] rounded-[var(--r-inner)] bg-ground px-3 py-2 text-[12px] shadow-[0_0_0_1px_var(--color-line),0_8px_20px_-10px_rgb(23_23_23/0.25)]"
      :style="{ left: `${tip.flip ? tip.x - 176 : tip.x + 12}px` }"
    >
      <div class="font-mono text-[11px] text-ink-2">{{ tip.when }}</div>
      <div v-for="r in tip.rows" :key="r.label" class="mt-1 flex items-center gap-2">
        <span class="size-2 shrink-0 rounded-[2px]" :style="{ background: r.color }" />
        <span class="min-w-0 flex-1 truncate text-ink-2">{{ r.label }}</span>
        <span class="num font-medium">{{ r.v === null ? 'Offline' : fmt(r.v) }}</span>
      </div>
    </div>
  </div>
</template>
