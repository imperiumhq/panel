export function samePanel(raw: string) {
  const u = new URL(raw, location.href)
  if (!u.pathname.startsWith('/api/relay/')) return u
  const here = new URL(u.pathname + u.search, location.origin)
  if (/^wss?:$/.test(u.protocol)) here.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return here
}
