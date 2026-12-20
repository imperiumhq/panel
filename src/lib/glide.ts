import { computed, nextTick, onMounted, onUnmounted, ref, watch, type Ref } from 'vue'
import { tweaks } from './tweaks'

type Box = { x: number; y: number; w: number; h: number }

export function useGlide(root: Ref<HTMLElement | undefined>, selector: string, active: Ref<number>) {
  const hover = ref(-1)
  const pressed = ref(-1)
  const snap = ref(true)
  const boot = ref(true)
  const boxes = ref<Box[]>([])
  let last = -1
  let ro: ResizeObserver | undefined

  const mode = computed(() => tweaks.switcher)

  function measure() {
    const items = root.value?.querySelectorAll<HTMLElement>(selector) ?? []
    boxes.value = [...items].map((el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }))
  }

  const place = (b: Box | undefined, down = false) =>
    b ? { transform: `translate(${b.x}px, ${b.y}px) scale(${down && mode.value !== 'instant' ? 0.96 : 1})`, width: `${b.w}px`, height: `${b.h}px` } : { opacity: 0 }

  const pill = computed(() => place(boxes.value[active.value], pressed.value === active.value))
  const shade = computed(() => {
    if (mode.value !== 'glide' || hover.value < 0 || hover.value === active.value) return { ...place(boxes.value[last]), opacity: 0 }
    return place(boxes.value[hover.value], pressed.value === hover.value)
  })

  function enter(i: number) {
    if (hover.value < 0 || hover.value === active.value) {
      last = i
      snap.value = true
      hover.value = i
      requestAnimationFrame(() => requestAnimationFrame(() => (snap.value = false)))
      return
    }
    last = i
    hover.value = i
  }
  function leave() {
    hover.value = -1
    pressed.value = -1
  }
  function down(i: number) {
    pressed.value = i
    const up = () => {
      pressed.value = -1
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  function over(e: PointerEvent, i: number) {
    if (e.pointerType === 'mouse') enter(i)
  }

  onMounted(() => {
    measure()
    document.fonts?.ready.then(measure)
    ro = new ResizeObserver(measure)
    if (root.value) ro.observe(root.value)
    requestAnimationFrame(() => requestAnimationFrame(() => (snap.value = boot.value = false)))
  })
  onUnmounted(() => ro?.disconnect())
  watch(active, () => nextTick(measure))

  const cls = computed(() => ({ 'glide-snap': snap.value, 'glide-boot': boot.value, 'glide-instant': mode.value === 'instant' }))

  return { pill, shade, snap, boot, cls, over, leave, down, measure }
}
