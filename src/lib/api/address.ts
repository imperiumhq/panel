const hex = /%([0-9a-f]{2})/gi

function bare(path: string) {
  let now = path
  for (let i = 0; i < 8; i++) {
    const next = now.replace(hex, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    if (next === now) return now
    now = next
  }
  return null
}

export function plainPath(path: string) {
  const text = bare(path)
  return text !== null && !/[\\\u0000-\u001f\u007f]/.test(text) && !text.split('/').some((part) => part === '.' || part === '..')
}

const reserved = /^(rpc(\/|$)|asset(\/|$)|img\/?$)/

export function routeAddress(base: string, here: string, id: string, path: string, query?: Record<string, string>): URL | null {
  const folder = `/api/plugins/${encodeURIComponent(id)}/`
  const text = path.replace(/^\/(?!\/)/, '')
  const rest = text.split(/[?#]/)[0]!
  if (text.startsWith('/') || /^([a-z]+:|[a-z][a-z0-9+.-]*:\/\/)/i.test(text) || /[\u0000-\u001f\u007f]/.test(text) || !plainPath(folder) || !plainPath(rest)) return null
  let root: URL
  let to: URL
  try {
    root = new URL(`${base}${folder}`, here)
    to = new URL(`${root.href}${text}`)
  } catch {
    return null
  }
  if (!root.pathname.endsWith(folder) || to.origin !== root.origin || to.username !== root.username || !to.pathname.startsWith(root.pathname)) return null
  let name: string
  try {
    name = decodeURIComponent(to.pathname.slice(root.pathname.length))
  } catch {
    name = to.pathname.slice(root.pathname.length)
  }
  if (reserved.test(name)) return null
  to.hash = ''
  for (const [k, v] of Object.entries(query ?? {})) to.searchParams.append(k, String(v))
  return to
}

export function webLink(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}
