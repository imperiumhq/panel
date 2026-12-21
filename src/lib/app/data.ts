import { reactive, ref } from 'vue'
import { findOpened, keepOpened } from './opened'

export type Power = 'running' | 'starting' | 'stopping' | 'offline' | 'installing' | 'unknown'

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
  players: number | null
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

export const folders = reactive<string[]>([])

export const servers = reactive<AppServer[]>([])

export const ramPct = (s: AppServer) => Math.round((s.ram / s.ramMax) * 100)
export const cpuNow = (s: AppServer) => s.cpu.at(-1) ?? 0

export const playerTrail = ref<number[]>([])

export type Note = { id: number; kind: 'backup' | 'crash' | 'invite' | 'update' | 'login' | 'node' | 'plugin'; title: string; body: string; ago: number; read: boolean; server?: string }

export const notes = reactive<Note[]>([])

export const ago = (m: number) => (m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 2880 ? 'Yesterday' : `${Math.floor(m / 1440)} days ago`)

export const me = reactive({
  name: '',
  display: '',
  email: '',
  pendingEmail: '',
  role: '',
  initials: '',
  twoFactor: false,
  joined: '',
})

export const currentId = ref(localStorage.getItem('panel-concept:server') || '')
export const guest = ref<AppServer | null>(null)
export const serverById = (id: string) => findOpened(servers, guest.value, id)

const blank = (id: string): AppServer => ({ id, name: '', game: '', loader: '', version: '', address: '', node: '', power: 'offline', players: 0, slots: 0, cpu: [], cpuMax: 100, ram: 0, ramMax: 1, folder: '', tags: [] })
let last: AppServer | null = null

export function current(): AppServer {
  last = keepOpened(serverById(currentId.value), last, currentId.value, blank)
  return last
}

export function pickServer(id: string) {
  currentId.value = id
  localStorage.setItem('panel-concept:server', id)
}
