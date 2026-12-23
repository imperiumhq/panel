import { plainPath } from './address'

const base = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/+$/, '') ?? ''
const open = ['login', 'signup', '2fa', 'forgot', 'reset', 'verify', 'invite', 'claim', '404']

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public field?: string,
  ) {
    super(message)
  }
}

export const onAuthRoute = () => open.includes(location.hash.replace(/^#\/?/, '').split(/[/?]/)[0].toLowerCase())

function toLogin() {
  if (onAuthRoute()) return
  location.hash = '#/login'
}

type Opts = { body?: unknown; query?: Record<string, string | number | boolean | undefined>; quiet401?: boolean; signal?: AbortSignal }

let inflight = 0
export const busy = () => inflight > 0

export const apiUrl = (path: string) => (/^\/api\//.test(path) ? `${base}${path}` : path)

export async function request<T = unknown>(method: string, path: string, opts: Opts = {}): Promise<T> {
  if (!plainPath(path.split('?')[0]!)) throw new ApiError(400, 'bad_path', 'That address is not allowed.')
  const q = opts.query ? Object.entries(opts.query).filter(([, v]) => v !== undefined) : []
  const url = `${base}/api${path}${q.length ? `?${new URLSearchParams(q.map(([k, v]) => [k, String(v)]))}` : ''}`
  let res: Response
  let text = ''
  inflight++
  try {
    res = await fetch(url, {
      method,
      credentials: 'include',
      headers: opts.body === undefined ? { accept: 'application/json' } : { accept: 'application/json', 'content-type': opts.body instanceof Blob ? opts.body.type || 'application/octet-stream' : 'application/json' },
      body: opts.body === undefined ? undefined : opts.body instanceof Blob ? opts.body : JSON.stringify(opts.body),
      signal: opts.signal,
    })
    if (res.status !== 204) text = await res.text()
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'network', 'Could not reach the panel. Check your connection and try again.')
  } finally {
    inflight--
  }
  if (res.status === 204) return undefined as T
  let data: unknown = undefined
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = undefined
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; field?: string } } | undefined)?.error
    const e = new ApiError(res.status, err?.code ?? 'http', err?.message ?? `The panel answered with ${res.status}.`, err?.field)
    if (res.status === 401 && !opts.quiet401) toLogin()
    throw e
  }
  return data as T
}

export const api = {
  get: <T>(path: string, query?: Opts['query'], opts: Omit<Opts, 'query'> = {}) => request<T>('GET', path, { ...opts, query }),
  post: <T>(path: string, body?: unknown, opts: Opts = {}) => request<T>('POST', path, { ...opts, body: body ?? {} }),
  put: <T>(path: string, body?: unknown, opts: Opts = {}) => request<T>('PUT', path, { ...opts, body: body ?? {} }),
  patch: <T>(path: string, body?: unknown, opts: Opts = {}) => request<T>('PATCH', path, { ...opts, body: body ?? {} }),
  del: <T>(path: string, body?: unknown, opts: Opts = {}) => request<T>('DELETE', path, { ...opts, body }),
}

const offline = new Set(['node_unlinked', 'node_offline', 'node_maintenance'])

export function message(e: unknown) {
  if (e instanceof ApiError && e.code === 'demo_read_only') return `${e.message} Self-host Imperium to do this for real.`
  if (e instanceof ApiError) return e.message
  return 'Something went wrong. Try again in a moment.'
}

export function nodeDown(e: unknown) {
  return e instanceof ApiError && offline.has(e.code)
}

export function titleFor(e: unknown, fallback: string) {
  if (nodeDown(e)) return 'The node is not reachable'
  if (e instanceof ApiError && e.code === 'demo_read_only') return 'Not in the demo'
  if (e instanceof ApiError && e.status === 403) return 'Not allowed'
  return fallback
}
