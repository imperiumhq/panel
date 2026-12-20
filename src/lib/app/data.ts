import { reactive, ref } from 'vue'
import { live } from '../api/client'

export type Power = 'running' | 'starting' | 'stopping' | 'offline' | 'installing'

export type AppServer = {
  id: string
  name: string
  game: string
  loader: string
  icon?: string
  version: string
  address: string
  node: string
  power: Power
  players: number
  slots: number
  cpu: number[]
  cpuMax: number
  ram: number
  ramMax: number
  folder: string
  tags: string[]
  pinned?: boolean
  owner?: string
}

const wave = (base: number, amp: number, seed: number) =>
  Array.from({ length: 24 }, (_, i) => Math.max(1, Math.round(base + Math.sin(i / 2.4 + seed) * amp + Math.cos(i * 1.7 + seed * 3) * amp * 0.4)))

export const folders = reactive<string[]>(['Community', 'Modded', 'Friends', 'Testing'])

export const servers = reactive<AppServer[]>([
  { id: 'smp', name: 'Survival SMP', game: 'minecraft', loader: 'paper', version: 'Paper 1.21.4', address: 'play.example.net', node: 'Falkenstein 1', power: 'running', players: 4, slots: 20, cpu: wave(38, 14, 1), cpuMax: 400, ram: 5.1, ramMax: 8, folder: 'Community', tags: ['Main'], pinned: true },
  { id: 'lobby', name: 'Lobby', game: 'minecraft', loader: 'velocity', version: 'Velocity 3.4', address: 'mc.example.net', node: 'Falkenstein 1', power: 'running', players: 11, slots: 200, cpu: wave(12, 5, 2), cpuMax: 200, ram: 0.9, ramMax: 2, folder: 'Community', tags: ['Proxy'] },
  { id: 'creative', name: 'Creative plots', game: 'minecraft', loader: 'purpur', version: 'Purpur 1.21.4', address: 'creative.example.net', node: 'Falkenstein 1', power: 'running', players: 2, slots: 40, cpu: wave(22, 8, 3), cpuMax: 200, ram: 3.4, ramMax: 6, folder: 'Community', tags: [] },
  { id: 'atm', name: 'All the Mods 10', game: 'minecraft', loader: 'neoforge', version: 'NeoForge 21.1', address: 'atm.example.net', node: 'Helsinki 2', power: 'offline', players: 0, slots: 10, cpu: wave(2, 1, 4), cpuMax: 400, ram: 0, ramMax: 12, folder: 'Modded', tags: ['Modpack'] },
  { id: 'fabric', name: 'Fabric skyblock', game: 'minecraft', loader: 'fabric', version: 'Fabric 0.16', address: 'sky.example.net', node: 'Helsinki 2', power: 'starting', players: 0, slots: 16, cpu: wave(64, 22, 5), cpuMax: 200, ram: 2.2, ramMax: 6, folder: 'Modded', tags: [] },
  { id: 'rust', name: 'Rust monthly', game: 'rust', loader: 'oxide', version: 'Rust · Oxide', address: 'rust.example.net:28015', node: 'Helsinki 2', power: 'running', players: 38, slots: 100, cpu: wave(120, 30, 7), cpuMax: 400, ram: 9.8, ramMax: 14, folder: 'Community', tags: ['Wipes Thursday'] },
  { id: 'rp', name: 'Los Santos RP', game: 'fivem', loader: 'txadmin', version: 'FXServer 12913', address: 'cfx.re/join/q8r4kz', node: 'Helsinki 2', power: 'running', players: 48, slots: 64, cpu: wave(160, 34, 12), cpuMax: 400, ram: 7.4, ramMax: 12, folder: 'Community', tags: ['Whitelist'] },
  { id: 'bot', name: 'SMP bot', game: 'discord', loader: 'node', version: 'Node.js 22', address: 'discord.gg/examplesmp', node: 'Falkenstein 1', power: 'running', players: 0, slots: 0, cpu: wave(3, 1, 8), cpuMax: 100, ram: 0.3, ramMax: 1, folder: 'Community', tags: ['Bot'] },
  { id: 'valheim', name: 'Viking weekends', game: 'valheim', loader: 'bepinex', version: 'Valheim · BepInEx', address: 'vh.example.net:2456', node: 'Falkenstein 1', power: 'running', players: 3, slots: 10, cpu: wave(48, 12, 9), cpuMax: 200, ram: 3.1, ramMax: 6, folder: 'Friends', tags: [] },
  { id: 'pal', name: 'Palworld co-op', game: 'palworld', loader: 'palworld', version: 'Palworld v0.4.13', address: 'pal.example.net:8211', node: 'Helsinki 2', power: 'offline', players: 0, slots: 16, cpu: wave(2, 1, 10), cpuMax: 400, ram: 0, ramMax: 16, folder: 'Friends', tags: [] },
  { id: 'terraria', name: 'Terraria journey', game: 'terraria', loader: 'tmodloader', version: 'tModLoader 2024.12', address: 'tr.example.net:7777', node: 'Falkenstein 1', power: 'running', players: 2, slots: 8, cpu: wave(16, 6, 11), cpuMax: 100, ram: 1.4, ramMax: 3, folder: 'Friends', tags: [] },
  { id: 'gmod', name: 'Downtown RP', game: 'gmod', loader: 'darkrp', version: 'DarkRP · x86-64', address: 'rp.example.net:27015', node: 'Helsinki 2', power: 'running', players: 37, slots: 64, cpu: wave(41, 12, 7), cpuMax: 300, ram: 3.2, ramMax: 6, folder: 'Community', tags: ['Steam'] },
  { id: 'test', name: 'Staging', game: 'minecraft', loader: 'folia', version: 'Folia 1.21.4', address: '10.0.4.12:25570', node: 'Falkenstein 1', power: 'running', players: 0, slots: 8, cpu: wave(6, 3, 6), cpuMax: 100, ram: 1.6, ramMax: 4, folder: 'Testing', tags: ['Private'], owner: 'mara' },
])

export const ramPct = (s: AppServer) => Math.round((s.ram / s.ramMax) * 100)
export const cpuNow = (s: AppServer) => s.cpu.at(-1) ?? 0

export const playerTrail = ref<number[]>(Array.from({ length: 24 }, (_, i) => 12 + Math.round(Math.sin(i / 3) * 4 + i / 4)))

let tick: ReturnType<typeof setInterval> | undefined
export function startHomeLive() {
  if (tick || live) return
  tick = setInterval(() => {
    for (const s of servers) {
      if (s.power === 'offline') continue
      const last = s.cpu.at(-1) ?? 10
      const base = s.power === 'starting' ? 70 : last
      const next = Math.max(1, Math.min(s.cpuMax * 0.9, base + (Math.random() - 0.5) * 12))
      s.cpu = [...s.cpu.slice(1), Math.round(next)]
      if (s.power === 'running') s.ram = Math.min(s.ramMax * 0.95, Math.max(0.4, +(s.ram + (Math.random() - 0.5) * 0.08).toFixed(2)))
    }
    const p = servers.find((x) => x.id === 'lobby')
    if (p && p.power === 'running') p.players = Math.max(4, Math.min(30, p.players + Math.round((Math.random() - 0.45) * 2)))
    playerTrail.value = [...playerTrail.value.slice(1), servers.reduce((a, x) => a + x.players, 0)]
  }, 1600)
}

export const hooks: { setPower?: (s: AppServer, action: 'start' | 'stop' | 'restart' | 'kill') => void } = {}

export function setPower(s: AppServer, action: 'start' | 'stop' | 'restart' | 'kill') {
  if (hooks.setPower) return hooks.setPower(s, action)
  if (action === 'start' || action === 'restart') {
    s.power = 'starting'
    setTimeout(() => {
      s.power = 'running'
      s.ram = +(s.ramMax * 0.3).toFixed(1)
    }, 2600)
  } else {
    s.power = action === 'kill' ? 'offline' : 'stopping'
    setTimeout(() => {
      s.power = 'offline'
      s.players = 0
      s.ram = 0
    }, action === 'kill' ? 0 : 1800)
  }
}

export type Note = { id: number; kind: 'backup' | 'crash' | 'invite' | 'update' | 'login' | 'node'; title: string; body: string; ago: number; read: boolean; server?: string }

export const notes = reactive<Note[]>([
  { id: 1, kind: 'crash', title: 'Fabric skyblock stopped unexpectedly', body: 'It ran out of memory and restarted on its own.', ago: 6, read: false, server: 'fabric' },
  { id: 2, kind: 'invite', title: 'Mara added you to Staging', body: 'You can use the console, files and backups.', ago: 42, read: false, server: 'test' },
  { id: 3, kind: 'backup', title: 'Backup finished on Survival SMP', body: '2.52 GiB, stored on Backblaze B2.', ago: 17, read: false, server: 'smp' },
  { id: 4, kind: 'update', title: 'Paper 1.21.4 build 232 is out', body: 'Survival SMP and Creative plots can update.', ago: 190, read: true },
  { id: 5, kind: 'login', title: 'New sign-in from Firefox on Linux', body: 'Berlin, Germany. If this was not you, revoke the session.', ago: 1440, read: true },
  { id: 6, kind: 'node', title: 'Helsinki 2 is back online', body: 'It was unreachable for 3 minutes.', ago: 2900, read: true },
])

export const ago = (m: number) => (m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 2880 ? 'Yesterday' : `${Math.floor(m / 1440)} days ago`)

export const me = reactive({
  name: 'luckyz',
  display: 'Lucky Z',
  email: 'luckyz@example.net',
  pendingEmail: '',
  role: 'Owner',
  initials: 'LZ',
  twoFactor: false,
  joined: 'March 2026',
})

export const emptyHome = ref(new URLSearchParams(location.search).has('empty'))

export const currentId = ref(localStorage.getItem('panel-concept:server') || 'smp')
export const current = () => servers.find((s) => s.id === currentId.value) ?? servers[0]
export function pickServer(id: string) {
  currentId.value = id
  localStorage.setItem('panel-concept:server', id)
}
