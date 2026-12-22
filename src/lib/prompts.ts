import { reactive, ref, toRaw, watch } from 'vue'
import { promptsApi } from './api/prompts'
import { user } from './api/session'
import { current, currentId, serverById } from './app/data'
import { policy } from './app/policy'
import { licenseMatches } from './fivem'
import { logs, state, type LogLine } from './runtime'

export type PromptKind = 'license' | 'eula' | 'java' | 'gslt' | 'steamDisk' | 'pidLimit' | 'hytale'

const steamGames = ['gmod', 'rust', 'valheim', 'palworld', 'terraria', 'cs2', 'srcds', 'ark', '7dtd', 'dayz']
const sourceGames = ['gmod', 'cs2', 'srcds', 'tf2']

type Rule = { kind: PromptKind; games: string[] | 'any'; match: RegExp[]; whileRunning?: boolean }

const rules: Rule[] = [
  { kind: 'license', games: ['fivem'], match: licenseMatches, whileRunning: true },
  { kind: 'eula', games: ['minecraft'], match: [/you need to agree to the eula in order to run the server/i] },
  {
    kind: 'java',
    games: ['minecraft'],
    match: [/requires running the server with java \d+/i, /java\.lang\.unsupportedclassversionerror/i, /unsupported major\.minor version/i, /has been compiled by a more recent version of the java runtime/i],
  },
  {
    kind: 'gslt',
    games: sourceGames,
    match: [/invalid game server login token/i, /no steam login token/i, /no steam account token was specified/i, /sv_setsteamaccount/i, /\bgslt\b.*\b(invalid|expired|missing|banned)\b/i],
    whileRunning: true,
  },
  { kind: 'steamDisk', games: steamGames, match: [/steamcmd needs 250mb of free disk space to update/i, /0x202 after update job/i] },
  { kind: 'pidLimit', games: 'any', match: [/unable to create (new )?native thread/i, /pthread_create failed/i, /resource temporarily unavailable.*thread/i, /failed to create thread/i] },
  { kind: 'hytale', games: ['hytale'], match: [/hytale.*(sign in|authenticat).*code/i, /oauth\.accounts\.hytale\.com/i], whileRunning: true },
]

const kinds: PromptKind[] = ['license', 'eula', 'java', 'gslt', 'steamDisk', 'pidLimit', 'hytale']
const liveRules = ref<Rule[] | null>(null)
const waiting: LogLine[] = []
let asking = false
let rulesFor = ''

async function loadRules(id: string) {
  rulesFor = id
  liveRules.value = null
  waiting.length = 0
  asking = true
  try {
    const list = await promptsApi.list(id)
    if (rulesFor !== id) return
    liveRules.value = list
      .filter((r) => kinds.includes(r.id as PromptKind))
      .map((r) => ({ kind: r.id as PromptKind, games: 'any' as const, match: r.patterns.flatMap((p) => { try { return [new RegExp(p, r.flags)] } catch { return [] } }), whileRunning: r.whileRunning }))
  } catch {
    if (rulesFor === id) liveRules.value = null
  } finally {
    if (rulesFor === id) {
      asking = false
      check(waiting.splice(0))
    }
  }
}

export const promptSettings = reactive({ enabled: true })
export const isAdmin = () => policy.admin

export const prompt = reactive({ open: null as PromptKind | null, line: '' })
const dismissed = reactive(new Set<string>())
const keyOf = (k: PromptKind) => `${currentId.value}:${k}`

export function close() {
  const k = prompt.open
  if (k) dismissed.add(keyOf(k))
  prompt.open = null
  if (k) {
    const id = currentId.value
    promptsApi.dismiss(id, k, 24).catch(() => {})
    if (liveRules.value && rulesFor === id) liveRules.value = liveRules.value.filter((r) => r.kind !== k)
  }
}

export function done(server = currentId.value) {
  if (server === currentId.value) prompt.open = null
}

const seen = new WeakSet<object>()
logs.value.forEach((l) => seen.add(toRaw(l)))

function fits(r: Rule) {
  const g = current().game
  return r.games === 'any' || r.games.includes(g)
}

function check(fresh: LogLine[]) {
  if (!promptSettings.enabled) return
  if (prompt.open) return
  if (asking) return void waiting.splice(0, waiting.length, ...[...waiting, ...fresh].slice(-500))
  for (const l of fresh) {
    const list = liveRules.value ?? rules
    const hit = list.find((r) => fits(r) && !dismissed.has(keyOf(r.kind)) && (r.whileRunning || state.power !== 'running') && r.match.some((m) => m.test(l.text)))
    if (hit) {
      prompt.open = hit.kind
      prompt.line = l.text
      return
    }
  }
}

watch(
  () => logs.value.at(-1),
  () => {
    const fresh: LogLine[] = []
    for (let i = logs.value.length - 1; i >= 0; i--) {
      const raw = toRaw(logs.value[i])
      if (seen.has(raw)) break
      seen.add(raw)
      fresh.unshift(logs.value[i])
    }
    if (fresh.length) check(fresh)
  },
)

watch(currentId, () => {
  prompt.open = null
})

watch([currentId, () => !!user.value && !!serverById(currentId.value)], ([id, ok]) => ok && rulesFor !== id && loadRules(id), { immediate: true })

export const deviceCode = (line: string) => /code ([A-Z0-9]{4}-[A-Z0-9]{4})/.exec(line)?.[1] ?? ''

export function neededJava(line: string) {
  const req = /with java (\d+)/i.exec(line)
  if (req) return Number(req[1])
  const cls = /class file version (\d+)/i.exec(line)
  if (cls) return Math.max(8, Number(cls[1]) - 44)
  return 21
}
