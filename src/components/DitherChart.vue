<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Sample, ServerEvent } from '../lib/runtime'
import { tweaks } from '../lib/tweaks'

type Metric = 'cpu' | 'mem' | 'players'

const props = defineProps<{ samples: Sample[]; most?: { cpu: number; mem: number; players: number }; metric: Metric; events: ServerEvent[]; animateKey: string }>()

type Spec = { max: number; fmt: (v: number) => string; ticks: number[] }
const quarters = (max: number) => [0, max / 4, max / 2, (max * 3) / 4, max]
const nice = (v: number) => {
  const unit = 10 ** Math.floor(Math.log10(Math.max(v, 1)))
  return [1, 2, 4, 5, 8, 10].map((k) => k * unit).find((k) => k >= v) ?? v
}
const known = computed(() => props.samples.map((p) => ({ ...p, players: p.players ?? 0 })))
const top = (k: Metric) => Math.max(0, ...known.value.map((p) => p[k]))
const s = computed<Spec>(() => {
  if (props.metric === 'cpu') {
    const max = Math.max(100, top('cpu') > 105 ? nice(top('cpu')) : 100)
    return { max, fmt: (v) => `${v.toFixed(0)}%`, ticks: quarters(max) }
  }
  if (props.metric === 'mem') {
    const max = props.most?.mem || nice(top('mem'))
    return { max, fmt: (v) => `${v.toFixed(2)} GiB`, ticks: quarters(max) }
  }
  const max = Math.max(4, nice(Math.max(top('players'), Math.min(props.most?.players ?? 0, 100))))
  return { max, fmt: (v) => `${Math.round(v)} online`, ticks: quarters(max) }
})
const tickText = (v: number) => (props.metric === 'cpu' ? `${Math.round(v)}%` : String(+v.toFixed(props.metric === 'mem' && s.value.max < 10 ? 1 : 0)))

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const H = 236
const pad = { l: 40, r: 10, t: 14, b: 26 }

const wrap = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const width = ref(800)
const hover = ref<number | null>(null)
const reveal = ref(1)
let ro: ResizeObserver | undefined
let raf = 0
let done: ReturnType<typeof setTimeout> | undefined

const t0 = computed(() => props.samples[0]?.t ?? 0)
const t1 = computed(() => props.samples.at(-1)?.t ?? 1)
const plotW = computed(() => width.value - pad.l - pad.r)
const plotH = H - pad.t - pad.b

const xOf = (t: number) => pad.l + ((t - t0.value) / Math.max(1, t1.value - t0.value)) * plotW.value
const yOf = (v: number) => pad.t + plotH - (Math.min(v, s.value.max) / s.value.max) * plotH

function valueAtX(x: number) {
  const n = props.samples.length
  if (n < 2) return 0
  const f = ((x - pad.l) / plotW.value) * (n - 1)
  const i = Math.max(0, Math.min(n - 2, Math.floor(f)))
  const k = f - i
  const a = known.value[i]![props.metric]
  const b = known.value[i + 1]![props.metric]
  return a + (b - a) * k
}

function css(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function draw() {
  const c = canvas.value
  if (!c) return
  const dpr = window.devicePixelRatio || 1
  c.width = width.value * dpr
  c.height = H * dpr
  c.style.width = `${width.value}px`
  c.style.height = `${H}px`
  const g = c.getContext('2d')!
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, width.value, H)

  const ink3 = css('--color-ink-3')
  const line = css('--color-line')
  const accent = css('--color-accent')
  const deep = css('--color-accent-deep')

  g.font = `10.5px ${css('--font-mono')}`
  g.textBaseline = 'middle'
  for (const tv of s.value.ticks) {
    const y = Math.round(yOf(tv)) + 0.5
    g.strokeStyle = line
    g.lineWidth = 1
    g.setLineDash(tv === 0 ? [] : [2, 3])
    g.beginPath()
    g.moveTo(pad.l, y)
    g.lineTo(width.value - pad.r, y)
    g.stroke()
    g.fillStyle = ink3
    g.textAlign = 'right'
    g.fillText(tickText(tv), pad.l - 8, y)
  }
  g.setLineDash([])

  const limitX = pad.l + plotW.value * reveal.value
  const n = props.samples.length
  const v = tweaks.timeline
  const px = (i: number) => pad.l + (i / Math.max(1, n - 1)) * plotW.value
  const py = (i: number) => yOf(known.value[i]![props.metric])
  const base = pad.t + plotH

  const trace = (step = false) => {
    g.beginPath()
    for (let i = 0; i < n; i++) {
      const x = px(i)
      const y = py(i)
      if (i === 0) g.moveTo(x, y)
      else if (step) {
        g.lineTo(x, py(i - 1))
        g.lineTo(x, y)
      } else {
        const ax = px(i - 1)
        const ay = py(i - 1)
        g.quadraticCurveTo(ax, ay, (ax + x) / 2, (ay + y) / 2)
      }
    }
  }

  const stroke = (w = 1.75, color: string | CanvasGradient = deep, step = false) => {
    g.strokeStyle = color
    g.lineWidth = w
    g.lineJoin = 'round'
    trace(step)
    g.stroke()
  }

  const area = (fill: string | CanvasGradient, step = false) => {
    trace(step)
    g.lineTo(px(n - 1), base)
    g.lineTo(px(0), base)
    g.closePath()
    g.fillStyle = fill
    g.fill()
  }

  g.save()
  g.beginPath()
  g.rect(pad.l, 0, limitX - pad.l, H)
  g.clip()

  if (v === 'dither' || v === 'halftone') {
    const cell = v === 'dither' ? 4 : 6
    const cols = Math.floor(plotW.value / cell)
    const rows = Math.floor(plotH / cell)
    g.fillStyle = accent
    for (let cx = 0; cx < cols; cx++) {
      const x = pad.l + cx * cell
      const yl = yOf(valueAtX(x + cell / 2))
      for (let cy = Math.max(0, Math.floor((yl - pad.t) / cell)); cy < rows; cy++) {
        const y = pad.t + cy * cell
        const intensity = 0.95 - ((y - yl) / plotH) * 2.1
        if (v === 'dither') {
          const th = (bayer[(cy % 4) * 4 + (cx % 4)] + 0.5) / 16
          if (intensity > th) {
            g.globalAlpha = 0.18 + Math.max(0, intensity) * 0.62
            g.fillRect(x, y, 3, 3)
          }
        } else if (intensity > 0.04) {
          g.globalAlpha = 0.85
          g.beginPath()
          g.arc(x + cell / 2, y + cell / 2, Math.max(0.5, (cell / 2 - 0.3) * Math.min(1, intensity)), 0, Math.PI * 2)
          g.fill()
        }
      }
    }
    g.globalAlpha = 1
    stroke()
  } else if (v === 'gradient') {
    const grad = g.createLinearGradient(0, pad.t, 0, base)
    grad.addColorStop(0, hexA(accent, 0.32))
    grad.addColorStop(1, hexA(accent, 0))
    area(grad)
    stroke(2)
  } else if (v === 'line') {
    const avg = known.value.reduce((a, p) => a + p[props.metric], 0) / Math.max(1, n)
    g.setLineDash([4, 4])
    g.strokeStyle = hexA(accent, 0.6)
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(pad.l, yOf(avg))
    g.lineTo(width.value - pad.r, yOf(avg))
    g.stroke()
    g.setLineDash([])
    stroke(2.25)
  } else if (v === 'stepped') {
    area(hexA(accent, 0.1), true)
    stroke(1.5, deep, true)
  } else if (v === 'bars') {
    const bw = 4
    const gap = 2
    const count = Math.floor(plotW.value / (bw + gap))
    for (let b = 0; b < count; b++) {
      const x = pad.l + b * (bw + gap)
      const val = valueAtX(x + bw / 2)
      const y = yOf(val)
      g.fillStyle = hover.value !== null && Math.abs(px(hover.value) - x) < bw + gap ? deep : hexA(accent, 0.35 + (val / s.value.max) * 0.65)
      roundTop(g, x, y, bw, base - y, 2)
    }
  } else if (v === 'heat') {
    const ramp = [rgbOf(accent), rgbOf(accent), rgbOf(css('--color-warn')), rgbOf(css('--color-bad'))]
    const heat = (k: number) => {
      const t = Math.max(0, Math.min(1, k)) * (ramp.length - 1)
      const i = Math.min(ramp.length - 2, Math.floor(t))
      const f = t - i
      return ramp[i].map((c, j) => Math.round(c + (ramp[i + 1][j] - c) * f))
    }
    const off = document.createElement('canvas')
    const w = Math.ceil(plotW.value)
    off.width = w
    off.height = Math.ceil(plotH)
    const o = off.getContext('2d')!
    const vals = Array.from({ length: w }, (_, x) => valueAtX(pad.l + x + 0.5))
    const R = 10
    for (let x = 0; x < w; x++) {
      const val = vals[x]
      let sum = 0
      let c = 0
      for (let j = Math.max(0, x - R); j <= Math.min(w - 1, x + R); j++) {
        sum += vals[j]
        c++
      }
      const k = Math.min(1, sum / c / s.value.max)
      const [r, gg, b] = heat(k)
      const top = yOf(val) - pad.t
      const grad = o.createLinearGradient(0, top, 0, plotH)
      grad.addColorStop(0, `rgba(${r},${gg},${b},${0.35 + k * 0.6})`)
      grad.addColorStop(1, `rgba(${r},${gg},${b},0.02)`)
      o.fillStyle = grad
      o.fillRect(x, top, 1, plotH - top)
    }
    g.save()
    g.filter = 'blur(1.5px)'
    g.drawImage(off, pad.l, pad.t)
    g.restore()
    const line = g.createLinearGradient(pad.l, 0, pad.l + plotW.value, 0)
    const stops = 48
    for (let i = 0; i <= stops; i++) {
      const [r, gg, b] = heat(Math.min(1, valueAtX(pad.l + (plotW.value * i) / stops) / s.value.max))
      line.addColorStop(i / stops, `rgb(${r},${gg},${b})`)
    }
    stroke(1.75, line)
  } else if (v === 'scatter') {
    g.fillStyle = accent
    for (let i = 0; i < n; i++) {
      const k = known.value[i]![props.metric] / s.value.max
      g.globalAlpha = 0.25 + k * 0.6
      g.beginPath()
      g.arc(px(i), py(i), 1.8, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
    const w = Math.max(3, Math.round(n / 40))
    g.strokeStyle = deep
    g.lineWidth = 2
    g.beginPath()
    for (let i = 0; i < n; i++) {
      let sum = 0
      let c = 0
      for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) {
        sum += known.value[j]![props.metric]
        c++
      }
      const y = yOf(sum / c)
      if (i === 0) g.moveTo(px(i), y)
      else g.lineTo(px(i), y)
    }
    g.stroke()
  }
  g.restore()

  g.fillStyle = ink3
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  const labels = 6
  for (let i = 0; i <= labels; i++) {
    const t = t0.value + ((t1.value - t0.value) * i) / labels
    const x = pad.l + (plotW.value * i) / labels
    g.textAlign = i === 0 ? 'left' : i === labels ? 'right' : 'center'
    g.fillText(fmtAxis(t), x, H - 6)
  }

  if (hover.value !== null && n) {
    const i = hover.value
    const x = px(i)
    const y = yOf(known.value[i]![props.metric])
    g.strokeStyle = css('--color-ink')
    g.globalAlpha = 0.35
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(Math.round(x) + 0.5, pad.t)
    g.lineTo(Math.round(x) + 0.5, pad.t + plotH)
    g.stroke()
    g.globalAlpha = 1
    g.fillStyle = css('--color-ground')
    g.strokeStyle = deep
    g.lineWidth = 2
    g.beginPath()
    g.arc(x, y, 4.5, 0, Math.PI * 2)
    g.fill()
    g.stroke()
  }
}

function rgbOf(hex: string) {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function hexA(hex: string, a: number) {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const gg = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgb(${r} ${gg} ${b} / ${a})`
}

function roundTop(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h)
  g.beginPath()
  g.moveTo(x, y + h)
  g.lineTo(x, y + rr)
  g.quadraticCurveTo(x, y, x + rr, y)
  g.lineTo(x + w - rr, y)
  g.quadraticCurveTo(x + w, y, x + w, y + rr)
  g.lineTo(x + w, y + h)
  g.closePath()
  g.fill()
}

function fmtAxis(t: number) {
  const span = t1.value - t0.value
  const d = new Date(t)
  if (span <= 5 * 60e3) return d.toLocaleTimeString('en-GB', { minute: '2-digit', second: '2-digit' })
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function onMove(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  const x = e.clientX - r.left
  if (x < pad.l || x > width.value - pad.r) {
    hover.value = null
    return
  }
  const n = props.samples.length
  hover.value = Math.round(((x - pad.l) / plotW.value) * (n - 1))
}

const tip = computed(() => {
  if (hover.value === null) return null
  const p = props.samples[hover.value]
  if (!p) return null
  const n = props.samples.length
  const x = pad.l + (hover.value / Math.max(1, n - 1)) * plotW.value
  return {
    x,
    flip: x > width.value - 190,
    time: new Date(p.t).toLocaleTimeString('en-GB'),
    value: props.metric === 'players' && p.players === null ? 'Players not known' : s.value.fmt(p[props.metric] ?? 0),
    players: p.players,
  }
})

const markers = computed(() =>
  props.events
    .filter((e) => e.t >= t0.value && e.t <= t1.value)
    .map((e) => ({ ...e, x: xOf(e.t) })),
)

const markerColor: Record<string, string> = {
  start: 'bg-good',
  restart: 'bg-ink',
  backup: 'bg-accent',
  join: 'bg-ink-2',
  warn: 'bg-warn',
}

function sweep() {
  cancelAnimationFrame(raf)
  const start = performance.now()
  const run = (now: number) => {
    const k = Math.min(1, (now - start) / 700)
    reveal.value = 1 - Math.pow(1 - k, 3)
    draw()
    if (k < 1) raf = requestAnimationFrame(run)
  }
  raf = requestAnimationFrame(run)
  clearTimeout(done)
  done = setTimeout(() => {
    cancelAnimationFrame(raf)
    reveal.value = 1
    draw()
  }, 760)
}

onMounted(() => {
  ro = new ResizeObserver(([e]) => {
    width.value = Math.max(240, Math.floor(e.contentRect.width))
    draw()
  })
  ro.observe(wrap.value!)
  sweep()
})

onBeforeUnmount(() => {
  ro?.disconnect()
  cancelAnimationFrame(raf)
  clearTimeout(done)
})

watch(() => [props.animateKey, tweaks.timeline], sweep)
watch(() => [tweaks.accent, tweaks.font, tweaks.mono], () => requestAnimationFrame(draw))
watch(() => [props.samples, props.samples.length, hover.value, s.value.max], draw, { deep: false })
watch(() => props.samples.at(-1)?.t, draw)
</script>

<template>
  <div ref="wrap" class="relative select-none">
    <canvas ref="canvas" class="block cursor-crosshair" @pointermove="onMove" @pointerleave="hover = null" />

    <div
      v-if="tip"
      class="pointer-events-none absolute top-2 z-10 w-[176px] rounded-[var(--r-inner)] bg-ground px-3 py-2.5 text-[12px] shadow-[0_0_0_1px_var(--color-line),0_12px_28px_-12px_rgb(23_23_23/0.28)]"
      :style="{ left: `${tip.flip ? tip.x - 188 : tip.x + 12}px` }"
    >
      <div class="font-mono text-[11px] text-ink-3">{{ tip.time }}</div>
      <div class="num mt-1 text-[15px] font-semibold tracking-tight">{{ tip.value }}</div>
      <div v-if="metric !== 'players'" class="num mt-0.5 text-ink-2">{{ tip.players === null ? 'Players not known' : `${tip.players} ${tip.players === 1 ? 'player' : 'players'} online` }}</div>
    </div>

    <div class="relative mt-1 h-7" :style="{ marginLeft: '0px' }">
      <div class="absolute top-[13px] h-px bg-line" :style="{ left: `${pad.l}px`, right: `${pad.r}px` }" />
      <div
        v-for="m in markers"
        :key="m.t + m.kind"
        class="group absolute top-1.5 -translate-x-1/2"
        :style="{ left: `${m.x}px` }"
      >
        <span class="block size-[15px] rounded-full bg-ground p-[4px] shadow-[0_0_0_1px_var(--color-edge)] transition-transform group-hover:scale-125">
          <span class="block size-full rounded-full" :class="markerColor[m.kind]" />
        </span>
        <span
          class="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[var(--r-sm)] bg-ink px-2 py-1 text-[11.5px] text-ground opacity-0 transition-opacity group-hover:opacity-100"
        >
          {{ m.label }}
        </span>
      </div>
    </div>
  </div>
</template>
