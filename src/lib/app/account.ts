import { reactive } from 'vue'

export type Passkey = { id: number | string; name: string; added: string; used: string }
export type Session = { id: number | string; device: 'laptop' | 'phone'; browser: string; os: string; city: string; ip: string; active: string; current?: boolean }
export type ApiKey = { id: number | string; name: string; prefix: string; scopes: string[]; used: string; from: string; ips: string[]; expires: string }
export type SshKey = { id: number | string; name: string; fp: string; added: string; used: string }
export type Event = { id: number; kind: 'signin' | 'server' | 'account'; text: string; where?: string; ip: string; at: string; day: string; tone?: 'good' | 'bad' | 'warn' }

export const passkeys = reactive<Passkey[]>([])

export const sessions = reactive<Session[]>([])

export const apiKeys = reactive<ApiKey[]>([])

export const sshKeys = reactive<SshKey[]>([])

export const connections = reactive([
  { id: 'discord' as const, name: 'Discord', as: '' },
  { id: 'github' as const, name: 'GitHub', as: '' },
  { id: 'google' as const, name: 'Google', as: '' },
])

export const events = reactive<Event[]>([])
