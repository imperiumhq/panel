const GAP = 300
let last = 0

function onClick(e: MouseEvent) {
  if (e.detail === 0) return
  const el = (e.target as Element | null)?.closest('button, a[href], [role="button"], [role="menuitem"], [role="tab"]')
  if (!el || el.closest('[data-rapid], .tp')) return
  const now = performance.now()
  if (now - last < GAP) {
    e.preventDefault()
    e.stopImmediatePropagation()
    return
  }
  last = now
}

window.addEventListener('click', onClick, true)
