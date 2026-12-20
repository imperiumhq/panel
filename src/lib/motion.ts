import { computed, ref } from 'vue'
import { speeds, tweaks } from './tweaks'

const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
export const reduced = ref(mq.matches)
mq.addEventListener('change', () => (reduced.value = mq.matches))

export const motion = computed(() => {
  const kind = tweaks.transition === 'none' ? 'none' : reduced.value ? 'fade' : tweaks.transition
  const [leave, enter] = reduced.value ? speeds.fast : speeds[tweaks.speed]
  return { kind, name: `pt-${kind}`, leave, enter }
})

export function usePageTransition(opts: { scroll?: boolean } = {}) {
  let held: HTMLElement | null = null

  function release() {
    if (held) held.style.minHeight = ''
    held = null
  }

  return computed(() => {
    const m = motion.value
    const none = m.kind === 'none'
    return {
      name: m.name,
      mode: none ? undefined : ('out-in' as const),
      css: !none,
      duration: none ? undefined : { enter: m.enter, leave: m.leave },
      onBeforeLeave(el: Element) {
        const box = (el as HTMLElement).parentElement
        if (!box || none) return
        release()
        box.style.minHeight = `${box.offsetHeight}px`
        held = box
      },
      onAfterLeave() {
        if (opts.scroll && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' })
      },
      onAfterEnter: release,
      onEnterCancelled: release,
    }
  })
}
