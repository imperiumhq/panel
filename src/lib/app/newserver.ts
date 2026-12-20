import { reactive, watch } from 'vue'
import { gameOf, type GameId } from './games'

const KEY = 'iq:new-server'

const blank = () => ({
  step: 0,
  reached: 0,
  phase: 'edit' as 'edit' | 'installing' | 'done',
  game: '' as GameId | '',
  software: '',
  version: '',
  name: '',
  named: false,
  desc: '',
  icon: '',
  folder: '',
  memory: 6,
  cpu: 3,
  disk: 25,
  node: '',
  start: true,
  eula: false,
  backup: true,
})

export type NewServer = ReturnType<typeof blank>

const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as NewServer | null
  } catch {
    return null
  }
})()

export const draft = reactive<NewServer>({ ...blank(), ...(saved ?? {}) })
if (draft.phase !== 'edit') Object.assign(draft, blank())

watch(draft, (s) => localStorage.setItem(KEY, JSON.stringify(s)), { deep: true })

export function resetDraft() {
  Object.assign(draft, blank())
}

const names: Record<GameId, string> = {
  minecraft: 'Survival world',
  bedrock: 'Bedrock realm',
  rust: 'Rust weekly',
  fivem: 'Roleplay city',
  valheim: 'Valheim',
  terraria: 'Terraria',
  palworld: 'Palworld',
  gmod: 'Sandbox',
  discord: 'Community bot',
}

export function pickGame(id: GameId) {
  if (draft.game === id) return
  const g = gameOf(id)!
  draft.game = id
  draft.software = g.software[0].id
  draft.version = g.software[0].versions[0]
  draft.memory = g.memory
  draft.cpu = g.cpu
  draft.disk = g.disk
  draft.eula = false
  draft.reached = 0
  if (!draft.named) draft.name = names[id]
}

export function pickSoftware(id: string) {
  const g = gameOf(draft.game)
  const s = g?.software.find((x) => x.id === id)
  if (!s) return
  draft.software = id
  if (!s.versions.includes(draft.version)) draft.version = s.versions[0]
  if (id === 'velocity') {
    draft.memory = 2
    draft.cpu = 2
    draft.disk = 5
  } else if (id === 'neoforge' || id === 'forge') {
    draft.memory = Math.max(draft.memory, 10)
    draft.cpu = Math.max(draft.cpu, 4)
  }
}

