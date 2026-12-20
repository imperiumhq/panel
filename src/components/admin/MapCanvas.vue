<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ res: number; paint: (img: ImageData) => void; paintKey: string; pixelated?: boolean; sea: string; cells?: number; showGrid?: boolean; label?: (col: number, row: number) => string }>(), { cells: 0 })
const emit = defineEmits<{ ground: [u: number, v: number] }>()

const box = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const W = ref(0)
const H = ref(0)
const k = ref(1)
const tx = ref(0)
const ty = ref(0)
const easing = ref(false)
const base = computed(() => Math.min(W.value, H.value))

function clamp() {
  const s = base.value * k.value
  tx.value = s <= W.value ? (W.value - s) / 2 : Math.min(0, Math.max(W.value - s, tx.value))
  ty.value = s <= H.value ? (H.value - s) / 2 : Math.min(0, Math.max(H.value - s, ty.value))
}

function zoomAt(cx: number, cy: number, next: number, ease = false) {
  const n = Math.min(10, Math.max(1, next))
  tx.value = cx - (cx - tx.value) * (n / k.value)
  ty.value = cy - (cy - ty.value) * (n / k.value)
  k.value = n
  easing.value = ease
  clamp()
}

function zoom(f: number) {
  zoomAt(W.value / 2, H.value / 2, k.value * f, true)
}

function reset() {
  easing.value = true
  k.value = 1
  clamp()
}

function focus(u: number, v: number, zoomTo = Math.max(k.value, 2.4)) {
  easing.value = true
  k.value = Math.min(10, zoomTo)
  tx.value = W.value / 2 - u * base.value * k.value
  ty.value = H.value / 2 - v * base.value * k.value
  clamp()
}
defineExpose({ focus, reset })

function wheel(e: WheelEvent) {
  e.preventDefault()
  const r = box.value!.getBoundingClientRect()
  zoomAt(e.clientX - r.left, e.clientY - r.top, k.value * Math.exp(-e.deltaY * 0.0022))
}

let start: { x: number; y: number; tx: number; ty: number; moved: boolean; id: number } | null = null
function down(e: PointerEvent) {
  if ((e.target as Element).closest('[data-marker]')) return
  start = { x: e.clientX, y: e.clientY, tx: tx.value, ty: ty.value, moved: false, id: e.pointerId }
}
function move(e: PointerEvent) {
  if (!start) return
  const dx = e.clientX - start.x
  const dy = e.clientY - start.y
  if (!start.moved && Math.hypot(dx, dy) < 4) return
  if (!start.moved) box.value?.setPointerCapture(start.id)
  start.moved = true
  easing.value = false
  tx.value = start.tx + dx
  ty.value = start.ty + dy
  clamp()
}
function up(e: PointerEvent) {
  if (!start) return
  const wasMove = start.moved
  start = null
  if (wasMove) return
  const r = box.value!.getBoundingClientRect()
  const u = (e.clientX - r.left - tx.value) / (base.value * k.value)
  const v = (e.clientY - r.top - ty.value) / (base.value * k.value)
  if (u >= 0 && u <= 1 && v >= 0 && v <= 1) emit('ground', u, v)
}

const place = (u: number, v: number) => ({ left: `${tx.value + u * base.value * k.value}px`, top: `${ty.value + v * base.value * k.value}px` })

const lines = computed(() => (props.cells ? Array.from({ length: props.cells - 1 }, (_, i) => ((i + 1) / props.cells) * 1000) : []))
const cellPx = computed(() => (props.cells ? (base.value * k.value) / props.cells : 0))
const labels = computed(() => {
  if (!props.showGrid || !props.cells || !props.label || cellPx.value < 30) return []
  const s = base.value * k.value
  const c0 = Math.max(0, Math.floor((-tx.value / s) * props.cells))
  const c1 = Math.min(props.cells - 1, Math.floor(((W.value - tx.value) / s) * props.cells))
  const r0 = Math.max(0, Math.floor((-ty.value / s) * props.cells))
  const r1 = Math.min(props.cells - 1, Math.floor(((H.value - ty.value) / s) * props.cells))
  const out: { t: string; u: number; v: number }[] = []
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push({ t: props.label(c, r), u: c / props.cells, v: r / props.cells })
  return out
})

function draw() {
  const c = canvas.value
  if (!c) return
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(props.res, props.res)
  props.paint(img)
  ctx.putImageData(img, 0, 0)
}
watch(() => props.paintKey, draw)

let ro: ResizeObserver | undefined
onMounted(() => {
  draw()
  ro = new ResizeObserver(() => {
    W.value = box.value!.clientWidth
    H.value = box.value!.clientHeight
    clamp()
  })
  ro.observe(box.value!)
  box.value!.addEventListener('wheel', wheel, { passive: false })
})
onBeforeUnmount(() => {
  ro?.disconnect()
  box.value?.removeEventListener('wheel', wheel)
})
</script>

<template>
  <div
    ref="box"
    class="map-box relative h-full w-full touch-none select-none overflow-hidden"
    :class="start?.moved ? 'cursor-grabbing' : 'cursor-crosshair'"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="start = null"
  >
    <div class="terrain absolute inset-0" :style="{ background: sea }" />
    <div
      class="absolute left-0 top-0 origin-top-left"
      :class="easing && 'ease'"
      :style="{ width: `${base}px`, height: `${base}px`, transform: `translate(${tx}px, ${ty}px) scale(${k})` }"
    >
      <canvas ref="canvas" :width="res" :height="res" class="terrain block size-full" :style="{ imageRendering: pixelated ? 'pixelated' : 'auto' }" />
      <svg v-if="showGrid && cells" viewBox="0 0 1000 1000" class="pointer-events-none absolute inset-0 size-full">
        <g class="grid-lines">
          <line v-for="x in lines" :key="`x${x}`" :x1="x" :x2="x" y1="0" y2="1000" vector-effect="non-scaling-stroke" />
          <line v-for="y in lines" :key="`y${y}`" :y1="y" :y2="y" x1="0" x2="1000" vector-effect="non-scaling-stroke" />
        </g>
      </svg>
    </div>
    <div class="pointer-events-none absolute inset-0" :class="easing && 'ease-children'">
      <span v-for="l in labels" :key="l.t" class="grid-label absolute pl-1 pt-0.5 font-mono text-[10px]" :style="place(l.u, l.v)">{{ l.t }}</span>
    </div>
    <div class="pointer-events-none absolute inset-0" :class="easing && 'ease-children'">
      <slot :place="place" :k="k" :size="base * k" />
    </div>
    <div class="absolute right-3 top-3 flex flex-col overflow-hidden rounded-[var(--r-ctl)] bg-ground shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.08)]" @pointerdown.stop>
      <button class="zbtn" title="Zoom in" :disabled="k >= 10" @click="zoom(1.6)">+</button>
      <span class="h-px bg-line" />
      <button class="zbtn" title="Zoom out" :disabled="k <= 1" @click="zoom(1 / 1.6)">−</button>
    </div>
    <slot name="over" :reset="reset" :k="k" />
  </div>
</template>

<style scoped>
.ease {
  transition: transform 0.45s var(--ease-out-soft);
}
.ease-children > :deep(*) {
  transition:
    left 0.45s var(--ease-out-soft),
    top 0.45s var(--ease-out-soft);
}
.grid-lines line {
  stroke: rgb(23 23 23 / 0.1);
  stroke-width: 0.6;
}
.grid-label {
  color: rgb(23 23 23 / 0.5);
}
.zbtn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  font-size: 16px;
  line-height: 1;
  color: var(--color-ink);
  transition: background-color 0.15s;
}
.zbtn:hover:not(:disabled) {
  background: var(--color-surface);
}
.zbtn:disabled {
  color: var(--color-ink-3);
}
:root[data-theme='dark'] .terrain {
  filter: brightness(0.78) saturate(0.9);
}
@media (prefers-reduced-motion: reduce) {
  .ease,
  .ease-children > :deep(*) {
    transition: none;
  }
}
</style>
