import { computed, nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'

export function useGrow<T>(list: Ref<T[]>, end: Ref<HTMLElement | undefined>, step = 60) {
  const size = ref(step)
  const rows = computed(() => (list.value.length > size.value ? list.value.slice(0, size.value) : list.value))
  let io: IntersectionObserver | undefined

  function look() {
    io?.disconnect()
    if (!end.value || size.value >= list.value.length) return
    io = new IntersectionObserver(
      ([e]) => {
        if (!e!.isIntersecting) return
        size.value += step
        nextTick(look)
      },
      { rootMargin: '1500px 0px' },
    )
    io.observe(end.value)
  }

  watch([end, () => list.value.length], look, { flush: 'post' })
  onBeforeUnmount(() => io?.disconnect())
  return rows
}
