import { ref } from 'vue'
import { toast } from './toast'

export function initials(n: string) {
  return n
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

export type ActKind = 'power' | 'files' | 'console' | 'backups' | 'users' | 'settings' | 'players'
export type Act = { id: number; at: number; who: string; player?: boolean; kind: ActKind; text: string; detail?: { lines?: { t: '+' | '-' | ' '; s: string }[]; command?: string; meta?: [string, string][] }; ip?: string }

export function copy(text: string, title = 'Copied', body?: string) {
  navigator.clipboard?.writeText(text).catch(() => {})
  toast({ title, body })
}

export const serverIcon = ref<string | null>(null)
