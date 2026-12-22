import { reactive } from 'vue'
import { learnGames } from '../app/games'
import { toast } from '../toast'
import type { FullTemplate, toBody } from '../admin/template-form'
import { loadTemplates } from './admin'
import { api, message, titleFor } from './client'
import type { EggPreview, GameInfo, GameKind, StoreEggDetail, StoreEggs, StoreView, LostValue, TemplateChange, TemplateMatch, TemplatePart, TemplateUpdate, TemplateVersion } from './contract'

const enc = encodeURIComponent
const t = (id: string) => `/admin/templates/${enc(id)}`

export type Saved = FullTemplate & { applied: number; queued: number }
export type UsingServer = { id: string; name: string; node: string; owner: string; ownStartup: boolean; busy: boolean }
export type Reading = { name: string; text?: string; url?: string; egg?: unknown }
export type ImportBody = { egg: unknown; game?: string; software?: string; name?: string; replace?: string; keep?: TemplatePart[]; apply?: boolean }

export const templatesApi = {
  list: () => api.get<FullTemplate[]>('/admin/templates'),
  one: (id: string) => api.get<FullTemplate>(t(id)),
  create: (b: ReturnType<typeof toBody>) => api.post<FullTemplate>('/admin/templates', b),
  save: (id: string, b: ReturnType<typeof toBody> & { updatedAt?: string; apply?: boolean }) => api.put<Saved>(t(id), b),
  turn: (id: string, enabled: boolean) => api.patch<FullTemplate>(t(id), { enabled }),
  remove: (id: string) => api.del<void>(t(id), {}),
  copy: (id: string) => api.post<FullTemplate>(`${t(id)}/copy`),
  order: (templates: string[]) => api.put<void>('/admin/templates/order', { templates }),
  egg: (id: string) => api.get<unknown>(`${t(id)}/egg`),
  servers: (id: string) => api.get<{ servers: UsingServer[] }>(`${t(id)}/servers`).then((r) => r.servers),
  move: (id: string, b: { to: string; servers: string[] | 'all'; keepStartup: boolean }) => api.post<{ moved: number; skipped: string[] }>(`${t(id)}/move`, b),
  read: (items: Reading[]) => api.post<{ items: EggPreview[] }>('/admin/templates/read', { items }).then((r) => r.items),
  compare: (template: string, egg: unknown) => api.post<TemplateMatch>('/admin/templates/compare', { template, egg }),
  import: (b: ImportBody) => api.post<Saved>('/admin/templates/import', b),
  versions: (id: string) => api.get<{ versions: TemplateVersion[] }>(`${t(id)}/versions`).then((r) => r.versions),
  version: (id: string, v: string) => api.get<{ changes: TemplateChange[]; lost: LostValue[] }>(`${t(id)}/versions/${enc(v)}`),
  restore: (id: string, v: string, apply: boolean) => api.post<Saved>(`${t(id)}/versions/${enc(v)}/restore`, { apply }),
  update: (id: string) => api.get<{ update: TemplateUpdate | null }>(`${t(id)}/update`).then((r) => r.update),
  takeUpdate: (id: string, b: { sha: string; keep: TemplatePart[]; apply: boolean }) => api.post<{ id: string; applied: number; queued: number }>(`${t(id)}/update`, b),
  skipUpdate: (id: string, sha: string) => api.post<void>(`${t(id)}/update/skip`, { sha }),
  games: () => api.get<GameInfo[]>('/admin/games'),
  game: (id: string, b: { name?: string; kind?: GameKind; enabled?: boolean }) => api.put<GameInfo>(`/admin/games/${enc(id)}`, b),
  gameOrder: (games: string[]) => api.put<GameInfo[]>('/admin/games', { games }),
}

export const storeApi = {
  view: () => api.get<StoreView>('/admin/store'),
  sync: (repo?: string) => api.post<StoreView>('/admin/store/sync', repo ? { repo } : {}),
  addRepo: (repo: string, branch: string) => api.post<StoreView>('/admin/store/repos', { repo, branch }),
  turnRepo: (id: string, enabled: boolean) => api.patch<StoreView>(`/admin/store/repos/${enc(id)}`, { enabled }),
  removeRepo: (id: string) => api.del<StoreView>(`/admin/store/repos/${enc(id)}`, {}),
  token: (token: string | null) => api.put<StoreView>('/admin/store/token', { token }),
  eggs: (q: { q?: string; repo?: string; offset?: number }) => api.get<StoreEggs>('/admin/store/eggs', q),
  egg: (id: string) => api.get<StoreEggDetail>(`/admin/store/eggs/${enc(id)}`),
  compare: (id: string, template: string) => api.get<TemplateMatch>(`/admin/store/eggs/${enc(id)}/compare/${enc(template)}`),
  install: (id: string, b: { sha: string; name?: string; game?: string; software?: string; replace?: string; keep?: TemplatePart[]; apply?: boolean }) => api.post<{ id: string; applied: number; queued: number }>(`/admin/store/eggs/${enc(id)}/install`, b),
}

export const shelf = reactive({ ready: false, error: '', list: [] as FullTemplate[], games: [] as GameInfo[], updates: [] as StoreView['updates'] })

export function takeGames(list: GameInfo[]) {
  shelf.games = list
  learnGames(list)
}

export async function loadShelf() {
  try {
    const [list, games, store] = await Promise.all([templatesApi.list(), templatesApi.games(), storeApi.view()])
    shelf.list = list
    shelf.updates = store.updates
    takeGames(games)
    Object.assign(shelf, { ready: true, error: '' })
  } catch (e) {
    shelf.error = message(e)
  }
}

export const refreshShelf = () => Promise.all([loadShelf(), loadTemplates().catch(() => {})])

export async function attempt<T>(what: string, f: () => Promise<T>): Promise<T | null> {
  try {
    return await f()
  } catch (e) {
    toast({ title: titleFor(e, what), body: message(e), tone: 'bad' }, 5600)
    return null
  }
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function reached(r: { applied: number; queued: number }) {
  const out = []
  if (r.applied) out.push(`${count(r.applied, 'server')} got the new start command or image.`)
  if (r.queued) out.push(`${count(r.queued, 'server')} ${r.queued === 1 ? 'uses' : 'use'} it from the next restart.`)
  return out.join(' ') || undefined
}
