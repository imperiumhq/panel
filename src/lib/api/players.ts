import { reactive } from 'vue'
import {
  addNote as mockAddNote,
  adminFor,
  banIdent as mockBanIdent,
  durations,
  gameOf,
  removeNote as mockRemoveNote,
  run as mockRun,
  targetsFor as mockTargets,
  unbanRow as mockUnbanRow,
  worldPos,
  type ActionId,
  type AdminGame,
  type AdminState,
  type Ban,
  type Broadcast,
  type GPlayer,
  type Ident,
  type LogEntry,
  type McWorld,
  type PNote,
  type Place,
  type Values,
} from '../gameadmin'
import { send } from '../mock'
import { toast } from '../toast'
import { api, live, message, nodeDown, titleFor } from './client'
import type { GamePlayer, PlayerNote } from './contract'
import { serverApi } from './server'

const s = (id: string) => `/servers/${encodeURIComponent(id)}`

export type ApiPlayer = GamePlayer & { firstSeen: string; lastSeen: string }
export type ApiAction = { id: string; action: string; player: { id: string | null; name: string } | null; by: string | null; reason: string | null; detail: Record<string, unknown> | null; command: string | null; at: string }
export type ApiBan = { id: string; identifier: string; name: string; reason: string; by: string | null; at: string; until: string | null }
export type ApiPlace = { id: string; world: string; name: string; x: number; z: number; kind: string }
export type ApiMap = { players: { id: string; name: string; x: number; y: number | null; z: number; world: string }[]; places: ApiPlace[]; online: number; reachable: boolean }
export type PlayerDetail = ApiPlayer & { notes: PlayerNote[]; actions: Omit<ApiAction, 'player'>[]; bans: (ApiBan & { liftedAt: string | null })[] }

export const playersApi = {
  list: (id: string, scope: 'online' | 'all' = 'all', q?: string) => api.get<{ items: ApiPlayer[]; reachable: boolean }>(`${s(id)}/players`, { scope, q: q || undefined }),
  get: (id: string, player: string) => api.get<PlayerDetail>(`${s(id)}/players/${player}`),
  act: (id: string, player: string, b: { action: string; reason?: string; text?: string; duration?: number; target?: unknown }) => api.post<ApiAction>(`${s(id)}/players/${player}/actions`, b),
  watch: (id: string, player: string, watched: boolean) => api.put<ApiPlayer>(`${s(id)}/players/${player}/watch`, { watched }),
  addNote: (id: string, player: string, kind: PNote['kind'], body: string) => api.post<PlayerNote>(`${s(id)}/players/${player}/notes`, { kind, body }),
  removeNote: (id: string, player: string, note: string) => api.del<void>(`${s(id)}/players/${player}/notes/${note}`),
  bans: (id: string) => api.get<ApiBan[]>(`${s(id)}/bans`),
  ban: (id: string, b: { identifier: string; name?: string; reason?: string; duration?: number }) => api.post<ApiBan>(`${s(id)}/bans`, b),
  lift: (id: string, ban: string) => api.del<void>(`${s(id)}/bans/${ban}`),
  moderation: (id: string, before?: string) => api.get<{ items: ApiAction[]; next: string | null }>(`${s(id)}/moderation`, { before, limit: 100 }),
  broadcasts: (id: string) => api.get<{ id: string; message: string; everyMins: number; enabled: boolean }[]>(`${s(id)}/broadcasts`),
  saveBroadcasts: (id: string, list: { message: string; everyMins: number; enabled?: boolean }[]) => api.put<{ id: string; message: string; everyMins: number; enabled: boolean }[]>(`${s(id)}/broadcasts`, { broadcasts: list }),
  say: (id: string, text: string) => api.post<{ command: string }>(`${s(id)}/say`, { text }),
  map: (id: string, world?: string) => api.get<ApiMap>(`${s(id)}/map`, { world }),
  savePlaces: (id: string, world: string, places: { name: string; x: number; z: number; kind?: string }[]) => api.put<ApiPlace[]>(`${s(id)}/map/places`, { world, places }),
}

export type Meta = { reachable: boolean; loaded: boolean; error: string; lastSeen: Record<string, string>; banned: Record<string, boolean> }
type LiveState = AdminState & { places: (Place & { world?: string })[] }

const store = reactive<Record<string, LiveState>>({})
export const meta = reactive<Record<string, Meta>>({})

const metaOf = (id: string) => (meta[id] ??= { reachable: true, loaded: false, error: '', lastSeen: {}, banned: {} })
const ms = (t: string | null) => (t ? new Date(t).getTime() : 0)
const daysSince = (t: string) => Math.max(0, Math.floor((Date.now() - ms(t)) / 86_400_000))
const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: nodeDown(e) ? 'The game server did not get it. Try again once the node is back.' : message(e), tone: 'bad' }, 5200)

const labels: Record<string, string> = { uuid: 'UUID', steam: 'SteamID', steam64: 'SteamID', steamid: 'SteamID', license: 'License', license2: 'License 2', discord: 'Discord', fivem: 'FiveM', xbl: 'Xbox', live: 'Live', net: 'Server ID', ip: 'IP' }

function identsOf(p: ApiPlayer): Ident[] {
  const out = Object.entries(p.identifiers ?? {})
    .filter(([k]) => k !== 'ip' && k !== 'net')
    .map(([k, v]) => ({ label: labels[k] ?? k, value: String(v) }))
  return out.length ? out : [{ label: 'ID', value: p.gameId }]
}

const SIZE: Record<AdminGame, number> = { minecraft: 3072, rust: 4250, fivem: 8000, gmod: 2048 }

export function toUV(game: AdminGame, x: number, z: number) {
  if (game === 'minecraft') return { u: x / SIZE.minecraft + 0.5, v: z / SIZE.minecraft + 0.5 }
  return { u: x / SIZE[game] + 0.5, v: 0.5 - z / SIZE[game] }
}

const clampUV = (n: number) => Math.min(0.98, Math.max(0.02, n))

function toPlayer(p: ApiPlayer, was?: GPlayer): GPlayer {
  return {
    id: p.id,
    name: p.name,
    ids: identsOf(p),
    ip: p.identifiers?.ip ?? '',
    ping: p.ping ?? 0,
    session: Math.round((p.sessionSecs ?? 0) / 60),
    hours: Math.round(p.playtimeSecs / 3600),
    first: daysSince(p.firstSeen),
    online: p.online,
    muted: was?.muted,
    frozen: was?.frozen,
    watched: p.watched,
    warnings: was?.warnings ?? 0,
    health: was?.health ?? 100,
    u: was?.u ?? 0.5,
    v: was?.v ?? 0.5,
    world: was?.world,
  }
}

function detailText(a: ApiAction): string | undefined {
  const d = a.detail ?? {}
  if (typeof d.text === 'string') return d.text
  if (typeof d.duration === 'number') return durations.find((x) => x.value === d.duration)?.label ?? `${d.duration} minutes`
  if (a.action === 'ban' && !a.reason) return 'Forever'
  if (typeof d.body === 'string') return d.body
  return undefined
}

const known = new Set<string>(['message', 'warn', 'mute', 'unmute', 'kick', 'ban', 'unban', 'teleport', 'heal', 'freeze', 'unfreeze', 'kill', 'strip', 'revive', 'slay', 'respawn', 'note'])

function toLog(a: ApiAction): LogEntry | null {
  if (!known.has(a.action)) return null
  return { id: Number(a.id), at: ms(a.at), action: a.action as ActionId, player: a.player?.name ?? 'someone', playerId: a.player?.id ?? '', by: a.by ?? 'Someone', reason: a.reason ?? undefined, detail: detailText(a) }
}

function toBan(b: ApiBan, st: LiveState): Ban {
  const who = st.players.find((p) => p.name === b.identifier || p.ids.some((i) => i.value === b.identifier || `license:${i.value}` === b.identifier))
  return { id: Number(b.id), playerId: who?.id ?? `ban-${b.id}`, name: b.name, ident: b.identifier, reason: b.reason || 'No reason given', by: b.by ?? 'Someone', at: ms(b.at), until: b.until ? ms(b.until) : null }
}

export function liveState(serverId: string, game: string): LiveState {
  if (!store[serverId]) store[serverId] = { game: gameOf(game) ?? 'minecraft', players: [], bans: [], log: [], notes: [], broadcasts: [], places: [] }
  return store[serverId]!
}

export async function loadPlayers(serverId: string, game: string) {
  const st = liveState(serverId, game)
  const m = metaOf(serverId)
  try {
    const r = await playersApi.list(serverId, 'all')
    const old = new Map(st.players.map((p) => [p.id, p]))
    st.players.splice(0, st.players.length, ...r.items.map((p) => toPlayer(p, old.get(p.id))))
    for (const p of r.items) {
      m.lastSeen[p.id] = p.lastSeen
      m.banned[p.id] = p.banned
    }
    m.reachable = r.reachable
    m.error = ''
  } catch (e) {
    m.error = message(e)
  } finally {
    m.loaded = true
  }
}

export async function loadBans(serverId: string, game: string) {
  const st = liveState(serverId, game)
  const list = await playersApi.bans(serverId).catch(() => null)
  if (list) st.bans.splice(0, st.bans.length, ...list.map((b) => toBan(b, st)))
}

export async function loadLog(serverId: string, game: string) {
  const st = liveState(serverId, game)
  const r = await playersApi.moderation(serverId).catch(() => null)
  if (!r) return
  st.log.splice(0, st.log.length, ...(r.items.map(toLog).filter(Boolean) as LogEntry[]))
  const warns: Record<string, number> = {}
  for (const l of st.log) if (l.action === 'warn') warns[l.playerId] = (warns[l.playerId] ?? 0) + 1
  for (const p of st.players) p.warnings = warns[p.id] ?? 0
}

export async function loadBroadcasts(serverId: string, game: string) {
  const st = liveState(serverId, game)
  const list = await playersApi.broadcasts(serverId).catch(() => null)
  if (list) st.broadcasts.splice(0, st.broadcasts.length, ...list.map((b) => ({ id: Number(b.id), message: b.message, every: b.everyMins })))
}

export async function loadMap(serverId: string, game: string) {
  const st = liveState(serverId, game)
  const r = await playersApi.map(serverId)
  st.places.splice(0, st.places.length, ...r.places.map((p) => ({ id: p.id, name: p.name, ...toUV(st.game, p.x, p.z), kind: (['monument', 'water', 'spawn', 'town'].includes(p.kind) ? p.kind : undefined) as Place['kind'], world: p.world })))
  for (const x of r.players) {
    const p = st.players.find((y) => y.id === x.id)
    if (!p) continue
    const uv = toUV(st.game, x.x, x.z)
    p.u = clampUV(uv.u)
    p.v = clampUV(uv.v)
    p.world = (['overworld', 'nether', 'end'].includes(x.world) ? x.world : 'overworld') as McWorld
  }
  metaOf(serverId).reachable = r.reachable
  return r
}

export async function loadAll(serverId: string, game: string) {
  await loadPlayers(serverId, game)
  await Promise.all([loadBans(serverId, game), loadLog(serverId, game), loadBroadcasts(serverId, game)])
}

export async function loadDetail(serverId: string, st: AdminState, p: GPlayer) {
  const d = await playersApi.get(serverId, p.id).catch(() => null)
  if (!d) return
  const others = st.notes.filter((n) => n.playerId !== p.id)
  const mine = d.notes.map((n) => ({ id: Number(n.id), playerId: p.id, kind: n.kind, body: n.body, by: n.by ?? 'Someone', at: ms(n.at) }))
  st.notes.splice(0, st.notes.length, ...mine, ...others)
  p.warnings = Math.max(p.warnings, mine.filter((n) => n.kind === 'warning').length)
  metaOf(serverId).banned[p.id] = d.banned
}

const serverOf = new WeakMap<object, string>()
export function serverFor(st: AdminState) {
  return serverOf.get(st) ?? Object.keys(store).find((k) => store[k] === st) ?? ''
}

export function stateFor(serverId: string, game: string): AdminState {
  if (!live) return adminFor(serverId, game)
  const st = liveState(serverId, game)
  serverOf.set(st, serverId)
  return st
}

export const isBanned = (st: AdminState, p: GPlayer) => (live ? !!meta[serverFor(st)]?.banned[p.id] : st.bans.some((b) => b.playerId === p.id))

export function targetsFor(st: AdminState, p: GPlayer, world?: McWorld) {
  if (!live) return mockTargets(st, p, world)
  const ppl = st.game === 'minecraft' || st.game === 'gmod' || st.game === 'rust' ? st.players.filter((x) => x.online && x.id !== p.id).map((x) => ({ value: `p:${x.id}`, label: x.name, group: 'Players' })) : []
  const pl = st.game === 'gmod' ? [] : (st.places as (Place & { world?: string })[]).filter((x) => st.game !== 'minecraft' || (x.world ?? 'overworld') === (world ?? 'overworld')).map((x) => ({ value: `m:${x.id}`, label: x.name, group: st.game === 'rust' ? 'Monuments' : 'Places' }))
  return [...pl, ...ppl]
}

function targetOf(st: AdminState, val: Values): unknown {
  if (val.u !== undefined && val.v !== undefined && (!val.target || val.target === 'point')) return worldPos(st.game, val.u, val.v)
  if (!val.target) return undefined
  const [kind, id] = val.target.split(':')
  return kind === 'p' ? `player:${id}` : `place:${id}`
}

const titles: Partial<Record<ActionId, (n: string) => string>> = {
  message: (n) => `Sent to ${n}`,
  warn: (n) => `Warned ${n}`,
  mute: (n) => `Muted ${n}`,
  unmute: (n) => `Unmuted ${n}`,
  kick: (n) => `Kicked ${n}`,
  ban: (n) => `Banned ${n}`,
  unban: (n) => `Unbanned ${n}`,
  teleport: (n) => `Teleported ${n}`,
  heal: (n) => `Healed ${n}`,
  freeze: (n) => `Froze ${n}`,
  unfreeze: (n) => `${n} can move again`,
  kill: (n) => `Killed ${n}`,
  strip: (n) => `Cleared ${n}'s inventory`,
  revive: (n) => `Revived ${n}`,
  slay: (n) => `Slayed ${n}`,
  respawn: (n) => `Respawned ${n}`,
}

export async function run(st: AdminState, a: ActionId, p: GPlayer, val: Values = {}): Promise<boolean> {
  if (!live) {
    mockRun(st, a, p, val)
    return true
  }
  const id = serverFor(st)
  try {
    await playersApi.act(id, p.id, { action: a, reason: val.reason?.trim() || undefined, text: val.text?.trim() || undefined, duration: val.duration || undefined, target: a === 'teleport' ? targetOf(st, val) : undefined })
    if (a === 'mute') p.muted = true
    if (a === 'unmute') p.muted = false
    if (a === 'freeze') p.frozen = true
    if (a === 'unfreeze') p.frozen = false
    const dur = durations.find((d) => d.value === (val.duration ?? 0))?.label
    const body = a === 'ban' ? (dur === 'Forever' || !val.duration ? 'They can not join again.' : `They can join again in ${dur?.toLowerCase()}.`) : a === 'kick' ? 'They can join again straight away.' : undefined
    toast({ title: titles[a]?.(p.name) ?? `Done: ${a} ${p.name}`, body, tone: a === 'ban' || a === 'kick' ? 'info' : undefined, action: a === 'ban' ? { label: 'Undo', run: () => void run(st, 'unban', p) } : a === 'mute' ? { label: 'Undo', run: () => void run(st, 'unmute', p) } : undefined })
    await loadAll(id, st.game)
    return true
  } catch (e) {
    fail(e, `Could not ${a} ${p.name}`)
    return false
  }
}

export async function addNote(st: AdminState, p: GPlayer, kind: PNote['kind'], body: string) {
  if (!live) return mockAddNote(st, p, kind, body)
  const id = serverFor(st)
  try {
    const n = await playersApi.addNote(id, p.id, kind, body)
    st.notes.unshift({ id: Number(n.id), playerId: p.id, kind: n.kind, body: n.body, by: n.by ?? 'You', at: ms(n.at) })
    if (kind === 'watch') p.watched = true
    if (kind === 'warning') p.warnings++
    loadLog(id, st.game)
  } catch (e) {
    fail(e, 'Could not add the note')
  }
}

export async function removeNote(st: AdminState, p: GPlayer, n: PNote) {
  if (!live) return mockRemoveNote(st, n)
  try {
    await playersApi.removeNote(serverFor(st), p.id, String(n.id))
    const i = st.notes.indexOf(n)
    if (i >= 0) st.notes.splice(i, 1)
    toast({ title: 'Note removed' })
  } catch (e) {
    fail(e, 'Could not remove the note')
  }
}

export async function setWatched(st: AdminState, p: GPlayer, watched: boolean) {
  p.watched = watched
  if (!live) return
  try {
    await playersApi.watch(serverFor(st), p.id, watched)
  } catch (e) {
    p.watched = !watched
    fail(e, watched ? 'Could not watch this player' : 'Could not stop watching')
  }
}

export async function banIdent(st: AdminState, ident: string, name: string, reason: string, duration: number): Promise<boolean> {
  if (!live) {
    mockBanIdent(st, ident, name, reason, duration)
    return true
  }
  const id = serverFor(st)
  try {
    await playersApi.ban(id, { identifier: ident, name: name || undefined, reason: reason || undefined, duration: duration || undefined })
    toast({ title: `Banned ${name || 'that ID'}`, body: 'They are blocked the next time they try to join.', tone: 'info' })
    await loadAll(id, st.game)
    return true
  } catch (e) {
    fail(e, `Could not ban ${name || 'that ID'}`)
    return false
  }
}

export async function unbanRow(st: AdminState, b: Ban) {
  if (!live) return mockUnbanRow(st, b)
  const id = serverFor(st)
  try {
    await playersApi.lift(id, String(b.id))
    toast({ title: `Unbanned ${b.name}`, body: 'They can join again.' })
    await loadAll(id, st.game)
  } catch (e) {
    fail(e, `Could not unban ${b.name}`)
  }
}

export async function say(serverId: string, text: string, fallback: string): Promise<boolean> {
  if (!live) {
    send(fallback)
    return true
  }
  try {
    await playersApi.say(serverId, text)
    return true
  } catch (e) {
    fail(e, 'Could not send the message')
    return false
  }
}

export async function command(serverId: string, cmd: string): Promise<boolean> {
  if (!live) {
    send(cmd)
    return true
  }
  try {
    await serverApi.command(serverId, cmd)
    return true
  } catch (e) {
    fail(e, 'Could not run that')
    return false
  }
}

export async function saveBroadcasts(st: AdminState, next: Broadcast[]): Promise<boolean> {
  if (!live) {
    st.broadcasts.splice(0, st.broadcasts.length, ...next)
    return true
  }
  try {
    const r = await playersApi.saveBroadcasts(
      serverFor(st),
      next.map((b) => ({ message: b.message, everyMins: b.every })),
    )
    st.broadcasts.splice(0, st.broadcasts.length, ...r.map((b) => ({ id: Number(b.id), message: b.message, every: b.everyMins })))
    return true
  } catch (e) {
    fail(e, 'Could not save the timed messages')
    return false
  }
}

export async function addPlace(st: AdminState, world: string, name: string, u: number, v: number): Promise<boolean> {
  const id = serverFor(st)
  const here = (st.places as (Place & { world?: string })[]).filter((p) => (p.world ?? 'overworld') === world)
  const pos = worldPos(st.game, u, v)
  try {
    await playersApi.savePlaces(id, world, [
      ...here.map((p) => {
        const w = worldPos(st.game, p.u, p.v)
        return { name: p.name, x: w.x, z: w.z, kind: p.kind ?? 'place' }
      }),
      { name, x: pos.x, z: pos.z, kind: 'place' },
    ])
    await loadMap(id, st.game)
    toast({ title: `Saved ${name}`, body: 'Staff can send players here.' })
    return true
  } catch (e) {
    fail(e, 'Could not save the place')
    return false
  }
}
