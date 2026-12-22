import type { BackupUpload } from './api/contract'
import { reactive } from 'vue'

export type Entry = { name: string; dir?: boolean; size?: number; ago: number; children?: Entry[] }

const KiB = 1024
const MiB = KiB * 1024

export const properties = [
  { key: 'motd', kind: 'text', label: 'Message of the day', hint: 'Shown in the server list' },
  { key: 'max-players', kind: 'number', label: 'Player slots', hint: 'Match your plan for best results' },
  { key: 'difficulty', kind: 'select', options: ['peaceful', 'easy', 'normal', 'hard'], label: 'Difficulty', hint: 'How hard mobs hit and how fast you get hungry' },
  { key: 'gamemode', kind: 'select', options: ['survival', 'creative', 'adventure', 'spectator'], label: 'Game mode', hint: 'For new players' },
  { key: 'pvp', kind: 'bool', label: 'PvP', hint: 'Players can hurt each other' },
  { key: 'white-list', kind: 'bool', label: 'Whitelist', hint: 'Only listed players can join' },
  { key: 'online-mode', kind: 'bool', label: 'Online mode', hint: 'Check accounts with Mojang' },
  { key: 'allow-flight', kind: 'bool', label: 'Allow flight', hint: 'Stops anti-cheat kicks on modded clients' },
  { key: 'view-distance', kind: 'range', min: 3, max: 32, label: 'View distance', hint: 'Chunks sent to players' },
  { key: 'simulation-distance', kind: 'range', min: 3, max: 32, label: 'Simulation distance', hint: 'Chunks that tick' },
  { key: 'spawn-protection', kind: 'number', label: 'Spawn protection', hint: 'Blocks around spawn only ops can edit' },
  { key: 'level-seed', kind: 'text', label: 'World seed', hint: 'Only used for new worlds' },
] as { key: string; kind: 'text' | 'number' | 'select' | 'bool' | 'range'; label: string; hint: string; options?: string[]; min?: number; max?: number }[]

export type Addon = {
  id: string
  name: string
  author: string
  desc: string
  downloads: number
  updated: number
  tags: string[]
  source: string
  installed?: string
  latest: string
  icon?: string
  banner?: string
  api?: 'modrinth' | 'hangar'
  ref?: string
  url?: string
}

export const plugins = reactive<Addon[]>([])

export const mods = reactive<Addon[]>([])

export type Backup = { id: number; name: string; ago: number; size: number; kind: 'Scheduled' | 'Manual' | 'Before a change'; offsite: boolean; upload: BackupUpload | null; busy: boolean; making?: boolean; pct?: number | null; restoreError?: string; locked?: boolean }

export const backups = reactive<Backup[]>([])

export type Software = { id: string; name: string; kind: 'Plugins' | 'Mods' | 'Vanilla' | 'Proxy'; desc: string; versions: string[] }

export const software: Software[] = [
  { id: 'paper', name: 'Paper', kind: 'Plugins', desc: 'Fast, stable and runs Bukkit and Spigot plugins. The usual choice.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.19.4', '1.18.2', '1.16.5', '1.12.2', '1.8.8'] },
  { id: 'purpur', name: 'Purpur', kind: 'Plugins', desc: 'Paper with hundreds of extra gameplay settings.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.19.4'] },
  { id: 'folia', name: 'Folia', kind: 'Plugins', desc: 'Paper split across CPU cores for very large servers.', versions: ['1.21.4', '1.20.6'] },
  { id: 'fabric', name: 'Fabric', kind: 'Mods', desc: 'Light and quick to update. Most performance mods live here.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.1', '1.19.2'] },
  { id: 'neoforge', name: 'NeoForge', kind: 'Mods', desc: 'The home of big modpacks like Create and ATM.', versions: ['1.21.4', '1.21.1', '1.20.6', '1.20.4'] },
  { id: 'forge', name: 'Forge', kind: 'Mods', desc: 'The classic loader, for older modpacks.', versions: ['1.20.1', '1.19.2', '1.18.2', '1.16.5', '1.12.2'] },
  { id: 'vanilla', name: 'Vanilla', kind: 'Vanilla', desc: 'The official server from Mojang, nothing added.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4'] },
  { id: 'velocity', name: 'Velocity', kind: 'Proxy', desc: 'A proxy that links several servers into one network.', versions: ['3.4.0', '3.3.0'] },
]

export function size(b: number) {
  if (b < KiB) return `${b} B`
  if (b < MiB) return `${(b / KiB).toFixed(1)} KiB`
  if (b < 1024 * MiB) return `${(b / MiB).toFixed(1)} MiB`
  return `${(b / 1024 / MiB).toFixed(2)} GiB`
}

export function ago(min: number) {
  if (min < 1) return 'just now'
  if (min < 60) return `${Math.round(min)} min ago`
  if (min < 60 * 24) return `${Math.round(min / 60)} h ago`
  return days(Math.max(1, daysBack(min)))
}

export function daysBack(min: number, now = new Date()) {
  const then = new Date(now.getTime() - min * 60_000)
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(then.getFullYear(), then.getMonth(), then.getDate())) / 86_400_000)
}

export function days(d: number) {
  if (d === 0) return 'today'
  if (d === 1) return 'yesterday'
  return `${d} days ago`
}

export function compact(n: number) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}k`
  return String(n)
}
