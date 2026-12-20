export function safeUrl(href: string) {
  try {
    const u = new URL(href)
    return u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

export function openExternal(href: string) {
  const u = safeUrl(href)
  if (u) window.open(u, '_blank', 'noopener,noreferrer')
}
