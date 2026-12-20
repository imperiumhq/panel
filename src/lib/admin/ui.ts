import type { IconRole } from '../../components/Ico.vue'
import { gameLabel, gameOf, softwareOf } from '../app/games'
import type { AdminNode, AuditKind, NodeStatus, ServerStatus } from './data'

export const nodeDot: Record<NodeStatus, string> = { online: 'bg-good', offline: 'bg-bad', draining: 'bg-warn', updating: 'bg-accent', unlinked: 'bg-edge', maintenance: 'bg-warn' }
export const nodeText: Record<NodeStatus, string> = { online: 'Online', offline: 'Offline', draining: 'Draining', updating: 'Updating', unlinked: 'Not connected', maintenance: 'Maintenance' }

export const serverDot: Record<ServerStatus, string> = { running: 'bg-good', offline: 'bg-edge', starting: 'bg-warn', installing: 'bg-accent', suspended: 'bg-ink-3', crashed: 'bg-bad', moving: 'bg-accent' }
export const serverText: Record<ServerStatus, string> = { running: 'Running', offline: 'Offline', starting: 'Starting', installing: 'Installing', suspended: 'Suspended', crashed: 'Crashed', moving: 'Moving' }

export const auditIcon: Record<AuditKind, IconRole> = { nodes: 'server', servers: 'gamepad', users: 'users', templates: 'tools', settings: 'settings', auth: 'shield', updates: 'update' }
export const auditLabel: Record<AuditKind, string> = { nodes: 'Nodes', servers: 'Servers', users: 'People', templates: 'Templates', settings: 'Settings', auth: 'Sign-ins', updates: 'Updates' }

export function beat(s: number) {
  if (s < 0) return 'Never'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  return `${Math.floor(s / 3600)} h ago`
}

export function gb(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)} TB`
  return `${Math.round(n * 10) / 10} GB`
}

export function days(d: number) {
  if (d < 1) return 'Today'
  if (d < 2) return 'Yesterday'
  if (d < 31) return `${Math.floor(d)} days ago`
  if (d < 365) return `${Math.floor(d / 30)} mo ago`
  return `${Math.floor(d / 365)} y ago`
}

export function seen(m: number) {
  if (m < 0) return 'Never'
  if (m < 5) return 'Active now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.floor(m / 60)} h ago`
  if (m < 2880) return 'Yesterday'
  return `${Math.floor(m / 1440)} days ago`
}

export function initials(n: string) {
  const p = n.replace(/[_-]/g, ' ').trim().split(/\s+/)
  return (p.length > 1 ? p[0][0] + p[1][0] : n.slice(0, 2)).toUpperCase()
}

export const usageTone = (p: number) => (p > 85 ? 'bg-bad' : p > 70 ? 'bg-warn' : 'bg-ink-2')

export function gameName(game: string, software?: string) {
  const g = gameOf(game)
  if (!g) return game
  const sw = softwareOf(g, software)
  return sw ? `${gameLabel(g)} · ${sw.name}` : gameLabel(g)
}

export const softwareName = (game: string, software: string) => softwareOf(gameOf(game), software)?.name ?? (software === 'spigot' ? 'Spigot' : software)

export const health = (n: AdminNode) => (n.status === 'offline' || n.status === 'unlinked' ? 'bad' : n.status !== 'online' ? 'warn' : Math.max(n.cpu.at(-1) ?? 0, (n.memory ? (n.mem / n.memory) * 100 : 0), (n.disk ? (n.diskUsed / n.disk) * 100 : 0)) > 85 ? 'warn' : 'good')

export const hue = (s: string) => {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

export function download(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 500)
}
