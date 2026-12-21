import { api, ApiError } from './client'
import type { Activity, Backup, FileTask, Me, Page, Power, Server, ServerCard } from './contract'

export type Signal = 'start' | 'stop' | 'restart' | 'kill'
export type FileItem = { name: string; kind: 'file' | 'directory' | 'symlink' | 'other'; size: number; mode: number; modifiedTs: number; symlinkTarget?: string }
export type Signin = { twoFactor: true } | { twoFactor: false; user: Me; server?: { id: string; name: string } }

const s = (id: string) => `/servers/${encodeURIComponent(id)}`

export const auth = {
  me: () => api.get<Me>('/me', undefined, { quiet401: true }),
  login: (login: string, password: string, remember = true, captcha?: string) => api.post<Signin>('/auth/login', { login, password, remember, ...(captcha ? { captcha } : {}) }, { quiet401: true }),
  twoFactor: (code: string) => api.post<Signin>('/auth/two-factor', { code }, { quiet401: true }),
  register: (b: { username: string; email: string; password: string; name?: string; invite?: string; captcha?: string }) => api.post<Signin | { confirm: true; email: string }>('/auth/register', b, { quiet401: true }),
  claim: (b: { code: string; username: string; email: string; password: string }) => api.post<Signin>('/auth/setup', b, { quiet401: true }),
  forgot: (email: string, captcha?: string) => api.post<{ ok: boolean; message: string }>('/auth/forgot', { email, ...(captcha ? { captcha } : {}) }),
  reset: (token: string, password: string) => api.post<void>('/auth/reset', { token, password }),
  verify: (token: string, password?: string) => api.post<Me | { needsPassword: true; username: string } | { user: Me }>('/auth/verify-email', { token, ...(password === undefined ? {} : { password }) }, { quiet401: true }),
  invite: (token: string) => api.post<{ username: string; email: string; name: string }>('/auth/invite', { token }, { quiet401: true }),
  joinWith: (b: { token: string; username: string; name: string; password: string }) => api.post<Signin>('/auth/invite/accept', b, { quiet401: true }),
  comeBack: () => api.post<Me>('/auth/return', {}, { quiet401: true }),
  logout: () => api.post<void>('/auth/logout', {}, { quiet401: true }),
  acceptInvite: (token: string) => api.post<{ server: { id: string; name: string }; permissions: string[]; added: boolean }>('/invites/accept', { token }),
}

export const serverApi = {
  list: () => api.get<ServerCard[]>('/servers', { live: 1 }),
  get: (id: string, live = true) => api.get<Server>(s(id), live ? { live: 1 } : undefined),
  power: (id: string, signal: Signal) => api.post<{ power: Power }>(`${s(id)}/power`, { signal }),
  command: (id: string, command: string) => api.post<{ ok: boolean }>(`${s(id)}/command`, { command }),
  wsToken: (id: string) => api.get<{ url: string; token: string; expiresAt: string | null }>(`${s(id)}/ws-token`),
  logs: (id: string, lines = 100) => api.get<{ lines: string[] }>(`${s(id)}/logs`, { lines }),
}

export const filesApi = {
  list: (id: string, directory: string) => api.get<{ directory: string; items: FileItem[] }>(`${s(id)}/files`, { directory }),
  read: (id: string, file: string) => api.get<{ file: string; content: string }>(`${s(id)}/files/contents`, { file }),
  write: (id: string, file: string, content: string) => api.put<{ file: string }>(`${s(id)}/files/contents`, { file, content }),
  folder: (id: string, path: string, name: string) => api.post<{ path: string }>(`${s(id)}/files/folder`, { path, name }),
  rename: (id: string, root: string, files: { from: string; to: string }[]) => api.put<{ renamed: number }>(`${s(id)}/files/rename`, { root, files }),
  remove: (id: string, root: string, files: string[]) => api.post<{ ok: boolean }>(`${s(id)}/files/delete`, { root, files }),
  uploadUrl: (id: string, directory: string) => api.post<{ url: string; expiresAt: string | null }>(`${s(id)}/files/upload-url`, { directory }),
  downloadUrl: (id: string, file: string) => api.get<{ url: string; expiresAt: string | null }>(`${s(id)}/files/download-url`, { file }),
  compress: async (id: string, root: string, files: string[]): Promise<{ path: string | null }> => {
    const r = await api.post<{ path: string | null } | { task: string; state: 'running' }>(`${s(id)}/files/compress`, { root, files })
    if (!('task' in r)) return r
    for (;;) {
      const t = await api.get<FileTask>(`${s(id)}/files/tasks/${r.task}`, { wait: 15 })
      if (t.state === 'done') return { path: t.result?.path ?? null }
      if (t.state === 'failed') throw new ApiError(502, 'daemon_error', t.error ?? 'The node could not make the archive.')
      await new Promise((done) => setTimeout(done, 1000))
    }
  },
}

export const backupsApi = {
  list: (id: string) => api.get<Backup[]>(`${s(id)}/backups`),
  create: (id: string, name: string, locked = false) => api.post<Backup>(`${s(id)}/backups`, { name, locked }),
  get: (id: string, backup: string) => api.get<Backup>(`${s(id)}/backups/${backup}`),
  update: (id: string, backup: string, b: { name?: string; locked?: boolean }) => api.patch<Backup>(`${s(id)}/backups/${backup}`, b),
  send: (id: string, backup: string) => api.post<Backup>(`${s(id)}/backups/${backup}/upload`),
  restore: (id: string, backup: string, truncate = false) => api.post<{ ok: boolean; running?: boolean }>(`${s(id)}/backups/${backup}/restore`, { truncate }),
  remove: (id: string, backup: string) => api.del<{ ok: boolean }>(`${s(id)}/backups/${backup}`, {}),
  downloadUrl: (id: string, backup: string) => api.get<{ url: string; expiresAt: string | null }>(`${s(id)}/backups/${backup}/download-url`),
}

export const activityApi = {
  list: (id: string, before?: string) => api.get<Page<Activity>>(`${s(id)}/activity`, { before, limit: 50 }),
}
