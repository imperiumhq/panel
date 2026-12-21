import { reactive, watch } from 'vue'
import type { TemplateChoice } from '../api/contract'
import { gameOf, softwareOf } from './games'

const KEY = 'iq:new-server'

const blank = () => ({
  step: 0,
  reached: 0,
  phase: 'edit' as 'edit' | 'installing' | 'done',
  game: '',
  software: '',
  template: '',
  values: {} as Record<string, string>,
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

const names: Record<string, string> = {
  minecraft: 'Survival world',
  bedrock: 'Bedrock realm',
  rust: 'Rust weekly',
  fivem: 'Roleplay city',
  gmod: 'Sandbox',
  discord: 'Community bot',
}

const gib = (mib: number | undefined, or: number) => (mib ? Math.max(1, Math.round(mib / 1024)) : or)

export function pickTemplate(t: TemplateChoice) {
  if (draft.template === t.id) return
  const g = gameOf(t.game)!
  const fresh = draft.game !== t.game
  Object.assign(draft, { game: t.game, software: t.software, template: t.id, values: {} })
  const proxy = t.software === 'velocity' || t.software === 'bungeecord' || t.software === 'waterfall'
  const heavy = t.software === 'neoforge' || t.software === 'forge'
  draft.memory = gib(t.defaults.memoryMiB, proxy ? 2 : heavy ? Math.max(g.memory, 10) : g.memory)
  draft.cpu = t.defaults.cpuPct ? Math.max(1, Math.round(t.defaults.cpuPct / 100)) : proxy ? 2 : heavy ? Math.max(g.cpu, 4) : g.cpu
  draft.disk = gib(t.defaults.diskMiB, proxy ? 5 : g.disk)
  if (!fresh) return
  draft.eula = false
  draft.reached = 0
  if (!draft.named) draft.name = names[t.game] ?? softwareOf(g, t.software)?.name ?? g.name
}
