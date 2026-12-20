import { reactive } from 'vue'

export function useGlide() {
  const g = reactive({ x: 0, y: 0, w: 0, h: 0, on: false, snap: true })

  function over(e: MouseEvent) {
    const box = e.currentTarget as HTMLElement
    const item = (e.target as HTMLElement).closest<HTMLElement>('[data-glide]')
    if (!item || !box.contains(item)) return
    if (item.dataset.glide === 'on') {
      g.on = false
      return
    }
    const a = box.getBoundingClientRect()
    const b = item.getBoundingClientRect()
    g.snap = !g.on
    g.x = b.left - a.left + box.scrollLeft
    g.y = b.top - a.top + box.scrollTop
    g.w = b.width
    g.h = b.height
    g.on = true
  }

  function leave() {
    g.on = false
  }

  const style = () => ({
    width: `${g.w}px`,
    height: `${g.h}px`,
    transform: `translate(${g.x}px, ${g.y}px)`,
    opacity: g.on ? 1 : 0,
    transition: g.snap ? 'opacity 0.15s' : undefined,
  })

  return { g, over, leave, style }
}
