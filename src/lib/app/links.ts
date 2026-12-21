type To = (m: RegExpMatchArray, q: URLSearchParams) => string

const keep = (q: URLSearchParams, ...names: string[]) => {
  const out = new URLSearchParams()
  for (const n of names) {
    const v = q.get(n)
    if (v) out.set(n, v)
  }
  return out.size ? `?${out}` : ''
}

const routes: [RegExp, To][] = [
  [/^\/reset$/, (_, q) => `reset${keep(q, 'token')}`],
  [/^\/verify(?:-email)?$/, (_, q) => `verify${keep(q, 'token')}`],
  [/^\/(?:register|signup)$/, (_, q) => `signup${keep(q, 'invite', 'email')}`],
  [/^\/invite$/, (_, q) => `invite${keep(q, 'invite', 'account', 'email')}`],
  [/^\/login$/, (_, q) => (q.get('twoFactor') ? '2fa' : `login${keep(q, 'error')}`)],
  [/^\/2fa$/, () => '2fa'],
  [/^\/servers\/([^/]+)$/, (m) => `servers/${m[1]}`],
  [/^\/account\/(.+)$/, (m, q) => `account/${m[1]}${q.size ? `?${q}` : ''}`],
]

export function pageFor(address: string): string | null {
  const [path, query = ''] = address.replace(/^#/, '').split(/\?(.*)/s) as [string, string?]
  const clean = `/${path.replace(/^\/+|\/+$/g, '')}`
  for (const [re, to] of routes) {
    const m = clean.match(re)
    if (m) return to(m, new URLSearchParams(query))
  }
  return null
}

const renamed = /^#?\/?(register|verify-email|login\/?\?(?:.*&)?twoFactor=)/

export const renamedPage = (hash: string) => (renamed.test(hash) ? pageFor(hash) : null)
