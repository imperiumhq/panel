<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { brand } from '../../lib/brand'

const props = withDefaults(defineProps<{ animate?: boolean; cell?: number; strength?: number; fade?: 'left' | 'right' | 'none' }>(), { cell: 4, strength: 1, fade: 'left' })

const el = ref<HTMLCanvasElement>()
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
let raf = 0
let last = 0
let t = 0
let cols = 0
let rows = 0
let rgb: [number, number, number] = [37, 99, 255]
let ro: ResizeObserver | null = null

function parse(c: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function colour() {
  const v = el.value ? getComputedStyle(el.value).getPropertyValue('--color-accent') : ''
  rgb = parse(brand.accent ?? '') ?? parse(v) ?? [37, 99, 255]
}

function size() {
  const c = el.value
  if (!c) return
  const r = c.getBoundingClientRect()
  cols = Math.max(1, Math.ceil(r.width / props.cell))
  rows = Math.max(1, Math.ceil(r.height / props.cell))
  c.width = cols * props.cell
  c.height = rows * props.cell
  draw()
}

function field(x: number, y: number) {
  const u = x / cols
  const v = y / rows
  const band = Math.sin((u * 1.4 - v * 0.8) * Math.PI * 2 + t)
  const swell = Math.sin((u * 0.6 + v * 1.1) * Math.PI * 2 - t * 0.5)
  const wave = 0.5 + 0.28 * band + 0.14 * swell
  const edge = props.fade === 'left' ? u : props.fade === 'right' ? 1 - u : 0.75
  const ramp = Math.pow(Math.min(1, Math.max(0, edge)), 1.3)
  return wave * (0.12 + 0.6 * ramp) * props.strength
}

function draw() {
  const c = el.value
  const ctx = c?.getContext('2d')
  if (!c || !ctx || !cols) return
  const img = ctx.createImageData(c.width, c.height)
  const d = img.data
  const s = props.cell
  const dot = Math.max(1, Math.round(s * 0.55))
  const w = c.width
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (field(x, y) <= bayer[(y & 3) * 4 + (x & 3)]) continue
      for (let py = 0; py < dot; py++) {
        let o = ((y * s + py) * w + x * s) * 4
        for (let px = 0; px < dot; px++, o += 4) {
          d[o] = rgb[0]
          d[o + 1] = rgb[1]
          d[o + 2] = rgb[2]
          d[o + 3] = 255
        }
      }
    }
  ctx.putImageData(img, 0, 0)
}

function tick(now: number) {
  raf = requestAnimationFrame(tick)
  if (document.hidden || now - last < 90) return
  last = now
  t += 0.035
  draw()
}

const motion = matchMedia('(prefers-reduced-motion: reduce)')
function start() {
  cancelAnimationFrame(raf)
  if (props.animate && !motion.matches) raf = requestAnimationFrame(tick)
  else draw()
}

onMounted(() => {
  colour()
  ro = new ResizeObserver(size)
  if (el.value) ro.observe(el.value)
  size()
  start()
  motion.addEventListener('change', start)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  motion.removeEventListener('change', start)
})

watch(
  () => brand.accent,
  () => {
    colour()
    draw()
  },
)
watch(() => props.animate, start)
</script>

<template>
  <canvas ref="el" class="dither pointer-events-none block size-full" aria-hidden="true" />
</template>

<style scoped>
.dither {
  image-rendering: pixelated;
}
</style>
