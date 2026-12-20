import { reactive, ref, toRaw, watch } from 'vue'
import { live } from './api/client'
import { promptsApi } from './api/prompts'
import { user } from './api/session'
import { current, currentId, me, servers } from './app/data'
import { licenseMatches } from './fivem'
import { limits, logs, state, type Level, type LogLine } from './mock'

export type PromptKind = 'license' | 'eula' | 'java' | 'gslt' | 'steamDisk' | 'pidLimit' | 'hytale'

export const steamGames = ['gmod', 'rust', 'valheim', 'palworld', 'terraria', 'cs2', 'srcds', 'ark', '7dtd', 'dayz']
const sourceGames = ['gmod', 'cs2', 'srcds', 'tf2']

type Rule = { kind: PromptKind; games: string[] | 'any'; match: RegExp[]; whileRunning?: boolean }

export const rules: Rule[] = [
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
let rulesFor = ''

async function loadRules(id: string) {
  rulesFor = id
  liveRules.value = null
  try {
    const list = await promptsApi.list(id)
    if (rulesFor !== id) return
    liveRules.value = list
      .filter((r) => kinds.includes(r.id as PromptKind))
      .map((r) => ({ kind: r.id as PromptKind, games: 'any' as const, match: r.patterns.flatMap((p) => { try { return [new RegExp(p, r.flags)] } catch { return [] } }), whileRunning: r.whileRunning }))
  } catch {
    if (rulesFor === id) liveRules.value = null
  }
}

export const promptSettings = reactive({ enabled: true, asUser: false })
export const isAdmin = () => !promptSettings.asUser && (me.role === 'Owner' || me.role === 'Admin')

export const prompt = reactive({ open: null as PromptKind | null, line: '' })
const dismissed = reactive(new Set<string>())
const keyOf = (k: PromptKind) => `${currentId.value}:${k}`
let forced: PromptKind | null = null

export function close() {
  const k = prompt.open
  if (k) dismissed.add(keyOf(k))
  prompt.open = null
  if (live && k) {
    const id = currentId.value
    promptsApi.dismiss(id, k, 24).catch(() => {})
    if (liveRules.value && rulesFor === id) liveRules.value = liveRules.value.filter((r) => r.kind !== k)
  }
}

export function done() {
  prompt.open = null
}

const seen = new WeakSet<object>()
logs.value.forEach((l) => seen.add(toRaw(l)))

function fits(r: Rule) {
  if (forced === r.kind) return true
  const g = current().game
  return r.games === 'any' || r.games.includes(g)
}

function check(fresh: LogLine[]) {
  if (!promptSettings.enabled && !forced) return
  if (prompt.open) return
  for (const l of fresh) {
    const list = live && liveRules.value && !forced ? liveRules.value : rules
    const hit = list.find((r) => fits(r) && !dismissed.has(keyOf(r.kind)) && (r.whileRunning || state.power !== 'running' || forced === r.kind) && r.match.some((m) => m.test(l.text)))
    if (hit) {
      prompt.open = hit.kind
      prompt.line = l.text
      forced = null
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
  forced = null
})

if (live) watch([currentId, () => !!user.value && servers.some((x) => x.id === currentId.value)], ([id, ok]) => ok && rulesFor !== id && loadRules(id), { immediate: true })

let injected = 0
export function inject(level: Level, text: string) {
  logs.value.push({ id: 1_000_000_000 + injected++, t: Date.now(), level, text })
}

export const samples: Record<PromptKind, [Level, string][]> = {
  license: [['ERROR', '[ citizen-server-impl] Server license key authentication failed: no license key was specified']],
  eula: [
    ['INFO', '[ServerMain/INFO]: Loaded 1290 recipes'],
    ['WARN', '[ServerMain/WARN]: Failed to load eula.txt'],
    ['INFO', '[ServerMain/INFO]: You need to agree to the EULA in order to run the server. Go to eula.txt for more info.'],
  ],
  java: [
    ['ERROR', 'Error: LinkageError occurred while loading main class io.papermc.paperclip.Main'],
    ['ERROR', 'java.lang.UnsupportedClassVersionError: io/papermc/paperclip/Main has been compiled by a more recent version of the Java Runtime (class file version 65.0), this version of the Java Runtime only recognizes class file versions up to 61.0'],
  ],
  gslt: [
    ['WARN', 'Invalid game server login token. Set a new one with sv_setsteamaccount.'],
    ['WARN', 'Logging into anonymous game server account, the server is hidden from the browser'],
  ],
  steamDisk: [
    ['INFO', 'Update state (0x61) downloading, progress: 41.87 (2311204417 / 5519874090)'],
    ['ERROR', "Error! App '258550' state is 0x202 after update job."],
  ],
  pidLimit: [
    ['ERROR', '[Server thread/ERROR]: java.lang.OutOfMemoryError: unable to create native thread: possibly out of memory or process/resource limits reached'],
    ['ERROR', 'pthread_create failed (EAGAIN) for thread "Netty Epoll Server IO #7"'],
  ],
  hytale: [
    ['INFO', '[HytaleServer] Starting Hytale dedicated server 2026.12.1'],
    ['WARN', '[HytaleServer] Sign in needed. Open https://oauth.accounts.hytale.com/device and enter the code WQ7K-M4PZ'],
  ],
}

export const deviceCode = (line: string) => /code ([A-Z0-9]{4}-[A-Z0-9]{4})/.exec(line)?.[1] ?? 'WQ7K-M4PZ'

export function neededJava(line: string) {
  const req = /with java (\d+)/i.exec(line)
  if (req) return Number(req[1])
  const cls = /class file version (\d+)/i.exec(line)
  if (cls) return Math.max(8, Number(cls[1]) - 44)
  return 21
}

export function demo(kind: PromptKind) {
  dismissed.delete(keyOf(kind))
  prompt.open = null
  promptSettings.asUser = false
  const rule = rules.find((r) => r.kind === kind)!
  if (!rule.whileRunning) {
    state.power = 'offline'
    state.online = []
  }
  if (kind === 'steamDisk') state.diskGiB = Math.max(state.diskGiB, limits.diskGiB - 0.2)
  forced = kind
  for (const [l, t] of samples[kind]) inject(l, t)
}

export type SteamInfo = { app: number; installed: number; latest: number; autoUpdate: boolean; hidden: boolean; busy: boolean }

export const steam = reactive<Record<string, SteamInfo>>({
  rust: { app: 258550, installed: 20961245, latest: 21048830, autoUpdate: true, hidden: false, busy: false },
  gmod: { app: 4020, installed: 19887120, latest: 19887120, autoUpdate: false, hidden: false, busy: false },
  valheim: { app: 896660, installed: 20112093, latest: 20112093, autoUpdate: true, hidden: false, busy: false },
  pal: { app: 2394010, installed: 20540012, latest: 20540012, autoUpdate: false, hidden: false, busy: false },
  terraria: { app: 105600, installed: 18871554, latest: 18871554, autoUpdate: false, hidden: false, busy: false },
})

export function steamFor(): SteamInfo | null {
  const s = current()
  if (!steamGames.includes(s.game)) return null
  return steam[s.id] ?? (steam[s.id] = { app: 0, installed: 1, latest: 1, autoUpdate: true, hidden: false, busy: false })
}

export function demoSteamUpdate() {
  const s = current()
  const info = steam[s.id] ?? (steam[s.id] = { app: 0, installed: 20961245, latest: 20961245, autoUpdate: true, hidden: false, busy: false })
  info.latest = info.installed + 87585
  info.hidden = false
}

export const demos = {
  license: () => demo('license'),
  eula: () => demo('eula'),
  java: () => demo('java'),
  gslt: () => demo('gslt'),
  steamDisk: () => demo('steamDisk'),
  pidLimit: () => demo('pidLimit'),
  pidLimitUser: () => {
    demo('pidLimit')
    promptSettings.asUser = true
  },
  hytale: () => demo('hytale'),
  steamUpdate: demoSteamUpdate,
}

if (import.meta.env.DEV) (window as any).__prompts = { ...demos, demo, inject, prompt, promptSettings, steam, close, done }
