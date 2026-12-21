import { startRegistration, startAuthentication } from '@simplewebauthn/browser'
import { watch } from 'vue'
import { apiKeys, connections, events, passkeys, sessions, sshKeys, type ApiKey, type Event, type Passkey, type Session, type SshKey } from '../app/account'
import { adopt, ownTweaks, tweaks, type Tweaks } from '../tweaks'
import { api } from './client'
import type { Activity, ApiKey as KeyRow, Me, NoticeKind, NotificationSettings, Page, QuietHours } from './contract'
import { signedIn, user } from './session'
import type { Signin } from './server'

type RawPasskey = { id: string; name: string; createdAt: string | null; usedAt: string | null }
type RawSession = { id: string; ip: string | null; userAgent: string | null; city: string | null; createdAt: string | null; seenAt: string | null; expiresAt: string | null; current: boolean; staff?: string | null }
type RawSsh = { id: string; name: string; fingerprint: string; publicKey: string; createdAt: string | null; usedAt: string | null }
type RawConnection = { provider: 'discord' | 'github' | 'google'; handle: string; createdAt: string | null }
export type NotifyPref = { event: NoticeKind; email: boolean; push: boolean; discord: boolean }

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (d: Date) => `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`

function dateText(t: string | null) {
  if (!t) return 'Never'
  const d = new Date(t)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Today'
  return day(d)
}

function sinceText(t: string | null) {
  if (!t) return 'Never'
  const mins = Math.round((Date.now() - new Date(t).getTime()) / 60000)
  if (mins < 2) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 1440) return `${Math.floor(mins / 60)} h ago`
  const days = Math.floor(mins / 1440)
  if (days === 1) return 'Yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`
  return day(new Date(t))
}

function untilText(t: string | null) {
  if (!t) return 'Never'
  const days = Math.ceil((new Date(t).getTime() - Date.now()) / 86400000)
  if (days <= 0) return 'Expired'
  return days === 1 ? 'Tomorrow' : `In ${days} days`
}

function agent(ua: string | null) {
  const s = ua ?? ''
  const browser = /Edg\//.test(s) ? 'Edge' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : /curl|bun|node/i.test(s) ? 'A script' : 'A browser'
  const os = /iPhone|iPad/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Mac OS X/.test(s) ? 'macOS' : /Windows/.test(s) ? 'Windows' : /Linux/.test(s) ? 'Linux' : 'an unknown system'
  return { browser, os, device: (/Mobile|iPhone|Android/.test(s) ? 'phone' : 'laptop') as Session['device'] }
}

const toPasskey = (p: RawPasskey): Passkey => ({ id: p.id, name: p.name, added: dateText(p.createdAt), used: sinceText(p.usedAt) })
const toSession = (s: RawSession): Session => ({ id: s.id, ...agent(s.userAgent), ...(s.staff ? { browser: `${s.staff}, an admin,` } : {}), city: s.city || 'Unknown place', ip: s.ip ?? '', active: s.current ? 'Active now' : sinceText(s.seenAt), current: s.current })
const toKey = (k: KeyRow): ApiKey => ({ id: k.id, name: k.name, prefix: k.prefix, scopes: k.scopes, used: sinceText(k.usedAt), from: k.usedIp ?? '', ips: k.allowedIps, expires: untilText(k.expiresAt) })
const toSsh = (k: RawSsh): SshKey => ({ id: k.id, name: k.name, fp: k.fingerprint, added: dateText(k.createdAt), used: sinceText(k.usedAt) })

const fill = <T>(list: T[], items: T[]) => list.splice(0, list.length, ...items)

export const accountApi = {
  profile: (b: { name?: string; username?: string; timeZone?: string }) => api.patch<Me>('/me', b),
  password: (current: string, password: string) => api.put<void>('/me/password', { current, password }),
  email: (email: string, password: string) => api.put<{ pending: string }>('/me/email', { email, password }),
  cancelEmail: () => api.del<void>('/me/email-change'),
  resendVerification: () => api.post<void>('/auth/resend-verification'),
  twoFactorStart: () => api.post<{ secret: string; url: string }>('/me/two-factor', {}),
  twoFactorConfirm: (code: string) => api.post<{ recoveryCodes: string[] }>('/me/two-factor', { code }),
  twoFactorOff: (b: { password?: string; code?: string }) => api.del<void>('/me/two-factor', b),
  passkeys: () => api.get<RawPasskey[]>('/me/passkeys'),
  removePasskey: (id: string) => api.del<void>(`/me/passkeys/${id}`, {}),
  renamePasskey: (id: string, name: string) => api.patch<RawPasskey>(`/me/passkeys/${id}`, { name }),
  recoveryState: () => api.get<{ enabled: boolean; remaining: number }>('/me/recovery-codes'),
  newRecoveryCodes: (b: { password: string } | { code: string }) => api.post<{ recoveryCodes: string[]; remaining: number }>('/me/recovery-codes', b),
  sessions: () => api.get<RawSession[]>('/me/sessions'),
  revokeSession: (id: string) => api.del<void>(`/me/sessions/${encodeURIComponent(id)}`, {}),
  keys: () => api.get<KeyRow[]>('/me/api-keys'),
  createKey: (b: { name: string; scopes: string[]; expiresAt?: string | null; allowedIps?: string[] }) => api.post<{ key: KeyRow; token: string }>('/me/api-keys', b),
  removeKey: (id: string) => api.del<void>(`/me/api-keys/${id}`, {}),
  ssh: () => api.get<RawSsh[]>('/me/ssh-keys'),
  addSsh: (name: string, publicKey: string) => api.post<RawSsh>('/me/ssh-keys', { name, publicKey }),
  removeSsh: (id: string) => api.del<void>(`/me/ssh-keys/${id}`, {}),
  connections: () => api.get<RawConnection[]>('/me/connections'),
  unlink: (provider: string) => api.del<void>(`/me/connections/${provider}`, {}),
  prefs: () => api.get<NotificationSettings>('/me/notification-prefs'),
  savePrefs: (b: { prefs?: NotifyPref[]; webhookUrl?: string | null; quietHours?: QuietHours | null }) => api.put<NotificationSettings>('/me/notification-prefs', b),
  testNotice: (channel: 'email' | 'discord') => api.post<{ sent: boolean }>('/me/notification-prefs/test', { channel }),
  activity: (cursor?: string) => api.get<Page<Activity>>('/me/activity', { cursor, limit: 100 }),
  appearance: (v: Record<string, unknown>) => api.put<{ appearance: Record<string, unknown> }>('/me/appearance', v),
}

export async function saveProfile(display: string, username: string, timeZone: string) {
  const u = await accountApi.profile({ name: display, username, timeZone })
  signedIn(u)
}

export const loadPasskeys = async () => fill(passkeys, (await accountApi.passkeys()).map(toPasskey))
export const loadSessions = async () => fill(sessions, (await accountApi.sessions()).map(toSession))
export const loadKeys = async () => fill(apiKeys, (await accountApi.keys()).map(toKey))
export const loadSsh = async () => fill(sshKeys, (await accountApi.ssh()).map(toSsh))

export async function loadConnections() {
  const rows = await accountApi.connections()
  for (const c of connections) c.as = rows.find((r) => r.provider === c.id)?.handle ?? ''
}

export async function addSsh(name: string, key: string) {
  sshKeys.push(toSsh(await accountApi.addSsh(name, key)))
}


export async function addPasskey(name: string) {
  const options = await api.post<Parameters<typeof startRegistration>[0]['optionsJSON']>('/me/passkeys', {})
  const response = await startRegistration({ optionsJSON: options })
  const p = await api.post<RawPasskey>('/me/passkeys', { name, response })
  passkeys.push(toPasskey(p))
}

export async function passkeySignIn() {
  const options = await api.post<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/auth/passkey/options', {}, { quiet401: true })
  const response = await startAuthentication({ optionsJSON: options })
  return api.post<Signin>('/auth/passkey', { response }, { quiet401: true })
}

export function passkeyName() {
  const a = agent(navigator.userAgent)
  return `${a.browser} on ${a.os}`
}

const serverWords: Record<string, string> = {
  'server.power.start': 'Started the server',
  'server.power.stop': 'Stopped the server',
  'server.power.restart': 'Restarted the server',
  'server.power.kill': 'Force stopped the server',
  'server.console.command': 'Ran a console command',
  'server.create': 'Created the server',
  'server.reinstall': 'Reinstalled the server',
  'server.settings': 'Changed the server settings',
  'server.crash.share': 'Shared a crash report',
  'backup.create': 'Made a backup',
  'backup.restore': 'Restored a backup',
  'backup.delete': 'Deleted a backup',
  'file.write': 'Edited a file',
  'file.upload': 'Uploaded files',
  'file.delete': 'Deleted files',
  'schedule.create': 'Made a schedule',
  'schedule.update': 'Changed a schedule',
  'schedule.delete': 'Deleted a schedule',
  'schedule.run': 'Ran a schedule',
  'content.install': 'Installed an add-on',
  'content.remove': 'Removed an add-on',
  'people.add': 'Added someone to a server',
  'people.invite': 'Invited someone to a server',
}

const accountWords: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed sign-in, wrong password',
  'auth.two_factor_failed': 'Failed two-step code',
  'auth.logout': 'Signed out',
  'auth.password_reset': 'Reset the password',
  'auth.reset_requested': 'Asked for a password reset',
  'account.password': 'Changed the password',
  'account.updated': 'Updated the profile',
  'account.email_requested': 'Asked to change the email address',
  'account.email_changed': 'Changed the email address',
  'account.email_verified': 'Verified the email address',
  'account.two_factor_enabled': 'Turned on two-step sign-in',
  'account.two_factor_disabled': 'Turned off two-step sign-in',
  'account.passkey_added': 'Added a passkey',
  'account.passkey_removed': 'Removed a passkey',
  'account.session_revoked': 'Signed out a device',
  'account.api_key_created': 'Created an API key',
  'account.api_key_deleted': 'Deleted an API key',
  'account.ssh_key_added': 'Added an SSH key',
  'account.ssh_key_removed': 'Removed an SSH key',
  'account.connection_added': 'Connected an account',
  'account.connection_removed': 'Disconnected an account',
  'auth.staff_login': 'An admin signed in as you',
  'account.joined': 'Accepted the invite',
  'account.discord_added': 'Saved a Discord webhook',
  'account.discord_removed': 'Removed the Discord webhook',
  'account.registered': 'Created the account',
  'account.verification_resent': 'Asked for a new verification email',
  'account.invite_accepted': 'Accepted an invite',
  'account.invite_declined': 'Declined an invite',
}

const plain = (e: string) => {
  const t = e.replace(/[._]/g, ' ')
  return t[0]!.toUpperCase() + t.slice(1)
}

function toEvent(a: Activity, i: number): Event {
  const d = new Date(a.at)
  const today = new Date()
  const yest = new Date(Date.now() - 86400000)
  const kind: Event['kind'] = a.event.startsWith('auth.') ? 'signin' : a.event.startsWith('account.') ? 'account' : 'server'
  const base = serverWords[a.event] ?? accountWords[a.event] ?? plain(a.event)
  const named = a.subject && kind === 'account' && /api_key|passkey|ssh_key|connection/.test(a.event) ? `${base} “${a.subject}”` : base
  return {
    id: Number(a.id) || i,
    kind,
    text: named,
    where: kind === 'server' ? a.subject || undefined : undefined,
    ip: a.ip ?? '',
    at: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
    day: d.toDateString() === today.toDateString() ? 'Today' : d.toDateString() === yest.toDateString() ? 'Yesterday' : `${d.getDate()} ${months[d.getMonth()]}`,
    tone: /failed/.test(a.event) ? 'bad' : a.event === 'auth.login' ? 'good' : undefined,
  }
}

export async function loadActivity() {
  const page = await accountApi.activity()
  fill(events, page.items.map(toEvent))
}

const synced: (keyof Tweaks)[] = Object.keys(tweaks) as (keyof Tweaks)[]
let applying = false
let timer: ReturnType<typeof setTimeout> | undefined

function applyAppearance(a: Record<string, unknown>) {
  const pick: Partial<Record<keyof Tweaks, unknown>> = {}
  for (const k of synced) if (k in a && typeof a[k] === typeof tweaks[k]) pick[k] = a[k]
  if (!Object.keys(pick).length) return
  applying = true
  adopt(pick as Partial<Tweaks>)
  setTimeout(() => (applying = false))
}

export function startAppearanceSync() {
  watch(
    () => user.value?.id,
    (id) => id && applyAppearance(user.value!.appearance ?? {}),
    { immediate: true },
  )
  watch(
    tweaks,
    () => {
      if (applying || !user.value) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        const own = ownTweaks()
        const v = Object.fromEntries(synced.map((k) => [k, own[k]]))
        accountApi.appearance(v).then((r) => user.value && (user.value.appearance = r.appearance)).catch(() => {})
      }, 1200)
    },
    { deep: true },
  )
}
