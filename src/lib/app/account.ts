import { reactive } from 'vue'

export type Passkey = { id: number | string; name: string; added: string; used: string }
export type Session = { id: number | string; device: 'laptop' | 'phone'; browser: string; os: string; city: string; ip: string; active: string; current?: boolean }
export type ApiKey = { id: number | string; name: string; prefix: string; scopes: string[]; used: string; expires: string }
export type SshKey = { id: number | string; name: string; fp: string; added: string; used: string }
export type Event = { id: number; kind: 'signin' | 'server' | 'account'; text: string; where?: string; ip: string; at: string; day: string; tone?: 'good' | 'bad' | 'warn' }

export const passkeys = reactive<Passkey[]>([
  { id: 1, name: 'MacBook Touch ID', added: '2 Mar 2026', used: 'Today' },
  { id: 2, name: 'YubiKey 5C', added: '14 Jun 2026', used: '3 weeks ago' },
])

export const sessions = reactive<Session[]>([
  { id: 1, device: 'laptop', browser: 'Firefox', os: 'Linux', city: 'Berlin', ip: '198.51.100.30', active: 'Active now', current: true },
  { id: 2, device: 'phone', browser: 'Safari', os: 'iOS', city: 'Berlin', ip: '198.51.100.31', active: '2 h ago' },
  { id: 3, device: 'laptop', browser: 'Chrome', os: 'Windows', city: 'Hamburg', ip: '198.51.100.35', active: '4 days ago' },
])

export const apiKeys = reactive<ApiKey[]>([
  { id: 1, name: 'Discord bot', prefix: 'imp_live_4f2a', scopes: ['servers:read', 'servers:power'], used: '12 min ago', expires: 'Never' },
  { id: 2, name: 'Backup script', prefix: 'imp_live_9c1e', scopes: ['backups'], used: 'Yesterday', expires: 'In 64 days' },
])

export const sshKeys = reactive<SshKey[]>([
  { id: 1, name: 'Work laptop', fp: 'SHA256:q3J8vN2kXbT0mY7fP1wLzR5cH9aE4uDgS6oK', added: '2 Mar 2026', used: 'Today' },
])

export const connections = reactive([
  { id: 'discord' as const, name: 'Discord', as: 'luckyz' },
  { id: 'github' as const, name: 'GitHub', as: 'luckyz-dev' },
  { id: 'google' as const, name: 'Google', as: '' },
])

export const events = reactive<Event[]>([
  { id: 1, kind: 'signin', text: 'Signed in with a passkey', ip: '198.51.100.30', at: '19:42', day: 'Today', tone: 'good' },
  { id: 2, kind: 'server', text: 'Restarted the server', where: 'Survival SMP', ip: '198.51.100.30', at: '19:10', day: 'Today' },
  { id: 3, kind: 'server', text: 'Edited server.properties', where: 'Survival SMP', ip: '198.51.100.30', at: '18:55', day: 'Today' },
  { id: 4, kind: 'account', text: 'Created the API key “Discord bot”', ip: '198.51.100.30', at: '16:20', day: 'Today' },
  { id: 5, kind: 'signin', text: 'Failed sign-in, wrong password', ip: '198.51.100.16', at: '03:12', day: 'Today', tone: 'bad' },
  { id: 6, kind: 'server', text: 'Installed 3 plugins', where: 'Creative plots', ip: '198.51.100.31', at: '22:41', day: 'Yesterday' },
  { id: 7, kind: 'server', text: 'Made a backup', where: 'Survival SMP', ip: '198.51.100.31', at: '21:03', day: 'Yesterday' },
  { id: 8, kind: 'account', text: 'Added Mara to the people on Staging', where: 'Staging', ip: '198.51.100.30', at: '14:30', day: 'Yesterday' },
  { id: 9, kind: 'signin', text: 'Signed in from a new browser', ip: '198.51.100.31', at: '09:02', day: 'Yesterday', tone: 'warn' },
  { id: 10, kind: 'account', text: 'Changed the password', ip: '198.51.100.30', at: '17:48', day: '16 Dec' },
  { id: 11, kind: 'server', text: 'Switched to Paper 1.21.4', where: 'Survival SMP', ip: '198.51.100.30', at: '17:30', day: '16 Dec' },
  { id: 12, kind: 'account', text: 'Connected GitHub', ip: '198.51.100.30', at: '11:15', day: '16 Dec' },
])
