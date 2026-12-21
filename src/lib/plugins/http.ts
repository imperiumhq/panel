import { api, ApiError } from '../api/client'
import type { AdminItem, DefaultBody, Policy, PolicyBody, PolicyResult, EnableBody, InstallResult, InstallUrl, Permission, PluginsResponse, RpcMethod, RpcMethods, ServerPlugins, SettingsBody, TrustBody } from './sdk/protocol'

const base = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/+$/, '') ?? ''
const enc = encodeURIComponent

export const absolute = (url: string) => (/^https?:\/\//.test(url) ? url : `${base}${url.startsWith('/') ? '' : '/'}${url}`)

export const pluginsApi = {
  list: () => api.get<PluginsResponse>('/plugins', undefined, { quiet401: true }),
  serverPlugins: (server: string) => api.get<ServerPlugins>(`/servers/${enc(server)}/plugins`),
  rpc: <M extends RpcMethod>(id: string, method: M, params: RpcMethods[M]['params'], signal?: AbortSignal) =>
    api.post<{ result: RpcMethods[M]['result'] }>(`/plugins/${enc(id)}/rpc`, { method, params }, { signal }).then((r) => r.result),
  installUrl: (b: InstallUrl) => api.post<InstallResult>('/admin/plugins', b),
  installFile: async (file: File, signature?: string) => {
    const form = new FormData()
    form.append('file', file)
    if (signature) form.append('signature', signature)
    const res = await fetch(`${base}/api/admin/plugins`, { method: 'POST', credentials: 'include', body: form, headers: { accept: 'application/json' } })
    const data = (await res.json().catch(() => undefined)) as { error?: { code?: string; message?: string; field?: string } } | InstallResult | undefined
    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string; field?: string } } | undefined)?.error
      throw new ApiError(res.status, err?.code ?? 'http', err?.message ?? `The panel answered with ${res.status}.`, err?.field)
    }
    return data as InstallResult
  },
  enable: (id: string, permissions?: Permission[]) => api.post<AdminItem>(`/admin/plugins/${enc(id)}/enable`, (permissions ? { permissions } : {}) satisfies EnableBody),
  disable: (id: string) => api.post<AdminItem>(`/admin/plugins/${enc(id)}/disable`, {}),
  trust: (id: string, trusted: boolean) => api.put<AdminItem>(`/admin/plugins/${enc(id)}/trust`, { trusted } satisfies TrustBody),
  settings: (id: string, settings: Record<string, unknown>) => api.put<AdminItem>(`/admin/plugins/${enc(id)}/settings`, { settings } satisfies SettingsBody),
  setDefault: (id: string, on: boolean) => api.put<AdminItem>(`/admin/plugins/${enc(id)}/default`, { default: on } satisfies DefaultBody),
  remove: (id: string) => api.del<{ ok: true }>(`/admin/plugins/${enc(id)}`),
  setPolicy: (b: PolicyBody) => api.put<PolicyResult>('/admin/plugins/policy', b),
  checkRevocations: () => api.post<{ checked: boolean; revoked: string[]; error?: string; status: Policy['revocations'] }>('/admin/plugins/revocations/check', {}),
}

export async function routeFetch(id: string, path: string, init: { method?: string; body?: unknown; query?: Record<string, string> }, signal: AbortSignal) {
  const clean = path.replace(/^\/+/, '')
  if (/(^|\/)\.\.?(\/|$)/.test(clean) || /^[a-z]+:/i.test(clean) || clean.includes('\\') || clean === 'rpc' || clean.startsWith('rpc/') || clean.startsWith('rpc?') || clean.startsWith('asset/') || clean === 'img' || clean.startsWith('img?')) throw new ApiError(400, 'bad_path', 'That path is not allowed.')
  const q = init.query ? `?${new URLSearchParams(Object.entries(init.query).map(([k, v]) => [k, String(v)]))}` : ''
  const method = (init.method ?? 'GET').toUpperCase()
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) throw new ApiError(400, 'bad_method', 'That method is not allowed.')
  const hasBody = init.body !== undefined && method !== 'GET'
  const res = await fetch(`${base}/api/plugins/${enc(id)}/${clean}${q}`, {
    method,
    credentials: 'include',
    headers: hasBody ? { accept: 'application/json', 'content-type': 'application/json' } : { accept: 'application/json' },
    body: hasBody ? JSON.stringify(init.body) : undefined,
    signal,
    redirect: 'error',
  })
  const type = res.headers.get('content-type') ?? ''
  const text = await res.text()
  if (text.length > 1_000_000) throw new ApiError(413, 'too_big', 'The plugin route answered with too much data.')
  let body: unknown = text
  if (type.includes('json')) {
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = text
    }
  }
  return { status: res.status, ok: res.ok, type: type.split(';')[0] ?? '', body }
}

const algos = { sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512' } as const

export async function verified(url: string, integrity: string) {
  const m = /^(sha256|sha384|sha512)-([A-Za-z0-9+/=]+)$/.exec(integrity.trim())
  if (!m) throw new Error('The package has no valid integrity hash.')
  if (!crypto?.subtle) throw new Error('The panel needs HTTPS or localhost to check plugin code.')
  const res = await fetch(absolute(url), { credentials: 'include', cache: 'force-cache' })
  if (!res.ok) throw new Error(`Could not download the plugin code (${res.status}).`)
  const buf = await res.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest(algos[m[1] as keyof typeof algos], buf))
  let bin = ''
  for (const b of digest) bin += String.fromCharCode(b)
  if (btoa(bin) !== m[2]) throw new Error('The plugin code does not match its integrity hash.')
  return new TextDecoder().decode(buf)
}

