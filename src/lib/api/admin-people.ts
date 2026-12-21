import type { AdminUser } from '../admin/data'
import { days, seen } from '../admin/ui'
import { attempt } from './attempt'
import { deleteUser as dropUser, loadServers, loadUsers } from './admin'
import { api } from './client'
import type { LimitKey, Me, UserLimits } from './contract'
import { startActing } from './session'

export type Mailed = { sent: true } | { sent: false; reason: string; url?: string }
export type AdminSession = { id: string; ip: string | null; userAgent: string; createdAt: string; seenAt: string; expiresAt: string; staff: string | null; current: boolean }

const at = (id: number, path = '') => `/admin/users/${id}${path}`

export const sendInvite = (u: AdminUser) => attempt('Could not send the invite', () => api.post<Mailed>(at(u.id, '/invite')))
export const sendResetLink = (u: AdminUser) => attempt('Could not send the link', () => api.post<Mailed>(at(u.id, '/reset')))

export const userSessions = (id: number) => api.get<AdminSession[]>(at(id, '/sessions'))
export const endSession = (id: number, session: string) => attempt('Could not end that session', () => api.del<void>(at(id, `/sessions/${encodeURIComponent(session)}`)).then(() => true))

export const userLimits = (id: number) => api.get<UserLimits>(at(id, '/limits'))
export const saveUserLimits = (id: number, change: Partial<Record<LimitKey, number | null>>, fields: Record<string, string>) => attempt('Could not save the limits', () => api.put<UserLimits>(at(id, '/limits'), change), fields)

export async function signInAs(u: AdminUser) {
  if (await attempt(`Could not sign in as ${u.name}`, () => api.post<Me>(at(u.id, '/sign-in-as')))) startActing()
}

export async function removeUser(u: AdminUser, servers: { to: number } | 'delete' | null) {
  if (servers !== 'delete') return dropUser(u, servers?.to)
  const ok = await attempt(`Could not delete ${u.name}`, () => api.del<void>(at(u.id), { deleteServers: true }).then(() => true))
  if (ok) await Promise.all([loadUsers(), loadServers()])
  return !!ok
}

export function deviceName(ua: string) {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Unknown browser'
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} on ${os}` : browser
}

export function since(t: string | null) {
  if (!t) return 'Never'
  const mins = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60_000))
  return mins < 60 * 48 ? seen(mins) : days(mins / 1440)
}
