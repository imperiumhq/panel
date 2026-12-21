import type { IconRole } from '../components/Ico.vue'

export type AdminGame = 'rust' | 'fivem' | 'gmod' | 'minecraft'

export type Ident = { label: string; value: string }

export type GPlayer = {
  id: string
  name: string
  ids: Ident[]
  ip: string
  ping: number
  session: number
  hours: number
  first: number
  online: boolean
  muted?: boolean
  frozen?: boolean
  watched?: boolean
  admin?: boolean
  sleeping?: boolean
  warnings: number
  job?: string
  team?: string
  held?: string
  health: number
  u: number
  v: number
  world?: 'overworld' | 'nether' | 'end'
  placed?: boolean
}

export type ActionId = 'message' | 'warn' | 'mute' | 'unmute' | 'kick' | 'ban' | 'unban' | 'teleport' | 'heal' | 'freeze' | 'unfreeze' | 'kill' | 'strip' | 'revive' | 'slay' | 'respawn' | 'note'

export type Field = 'reason' | 'text' | 'duration' | 'target' | 'channels'

export type ActionDef = { id: ActionId; label: string; icon: IconRole; group: 'Talk' | 'Moderate' | 'In game'; fields: Field[]; danger?: boolean; verb: string }

export type LogEntry = { id: number; at: number; action: ActionId; player: string; playerId: string; by: string; reason?: string; detail?: string }
export type Ban = { id: number; playerId: string; name: string; ident: string; reason: string; by: string; at: number; until: number | null }
export type PNote = { id: number; playerId: string; kind: 'note' | 'warning' | 'watch'; body: string; by: string; at: number }
export type Broadcast = { id: number; message: string; every: number }
export type Place = { id: string; name: string; u: number; v: number; kind?: 'monument' | 'water' | 'spawn' | 'town' }

export type AdminState = { size?: number; game: AdminGame; players: GPlayer[]; bans: Ban[]; log: LogEntry[]; notes: PNote[]; broadcasts: Broadcast[]; places: Place[] }

const MIN = 60_000
const now = () => Date.now()

export type McWorld = 'overworld' | 'nether' | 'end'

export const durations = [
  { value: 60, label: '1 hour' },
  { value: 360, label: '6 hours' },
  { value: 1440, label: '1 day' },
  { value: 4320, label: '3 days' },
  { value: 10080, label: '1 week' },
  { value: 43200, label: '30 days' },
  { value: 0, label: 'Forever' },
]

const talk = (game: AdminGame): ActionDef[] => [
  { id: 'message', label: 'Message', icon: 'message', group: 'Talk', fields: ['text'], verb: 'Send' },
  ...(game === 'minecraft' ? [] : [{ id: 'warn', label: 'Warn', icon: 'warning', group: 'Talk', fields: ['reason'], verb: 'Warn' } as ActionDef]),
]

export function actionsFor(game: AdminGame): ActionDef[] {
  const mod: ActionDef[] = [
    ...(game === 'minecraft' ? [] : [{ id: 'mute', label: 'Mute', icon: 'message', group: 'Moderate', fields: game === 'fivem' ? ['duration', 'reason'] : ['channels', 'duration', 'reason'], verb: 'Mute' } as ActionDef]),
    { id: 'kick', label: 'Kick', icon: 'logout', group: 'Moderate', fields: ['reason'], verb: 'Kick', danger: true },
    { id: 'ban', label: 'Ban', icon: 'ban', group: 'Moderate', fields: ['reason', 'duration'], verb: 'Ban', danger: true },
  ]
  const tp: ActionDef = { id: 'teleport', label: 'Teleport', icon: 'location', group: 'In game', fields: ['target'], verb: 'Teleport' }
  const game_: Record<AdminGame, ActionDef[]> = {
    rust: [
      tp,
      { id: 'heal', label: 'Heal', icon: 'sparkle', group: 'In game', fields: [], verb: 'Heal' },
      { id: 'freeze', label: 'Freeze', icon: 'pause', group: 'In game', fields: [], verb: 'Freeze' },
      { id: 'strip', label: 'Clear inventory', icon: 'trash', group: 'In game', fields: [], verb: 'Clear inventory', danger: true },
      { id: 'kill', label: 'Kill', icon: 'close', group: 'In game', fields: [], verb: 'Kill', danger: true },
    ],
    fivem: [
      tp,
      { id: 'revive', label: 'Revive', icon: 'sparkle', group: 'In game', fields: [], verb: 'Revive' },
      { id: 'heal', label: 'Heal', icon: 'sparkle', group: 'In game', fields: [], verb: 'Heal' },
      { id: 'freeze', label: 'Freeze', icon: 'pause', group: 'In game', fields: [], verb: 'Freeze' },
    ],
    gmod: [
      tp,
      { id: 'freeze', label: 'Freeze', icon: 'pause', group: 'In game', fields: [], verb: 'Freeze' },
      { id: 'respawn', label: 'Respawn', icon: 'restart', group: 'In game', fields: [], verb: 'Respawn' },
      { id: 'slay', label: 'Slay', icon: 'close', group: 'In game', fields: [], verb: 'Slay', danger: true },
    ],
    minecraft: [tp, { id: 'heal', label: 'Heal', icon: 'sparkle', group: 'In game', fields: [], verb: 'Heal' }],
  }
  return [...talk(game), ...mod, ...game_[game]]
}

export const verbs: Record<ActionId, string> = {
  message: 'messaged',
  warn: 'warned',
  mute: 'muted',
  unmute: 'unmuted',
  kick: 'kicked',
  ban: 'banned',
  unban: 'unbanned',
  teleport: 'teleported',
  heal: 'healed',
  freeze: 'froze',
  unfreeze: 'unfroze',
  kill: 'killed',
  strip: 'cleared the inventory of',
  revive: 'revived',
  slay: 'slayed',
  respawn: 'respawned',
  note: 'added a note to',
}

export const actionIcon: Record<ActionId, IconRole> = {
  message: 'message',
  warn: 'warning',
  mute: 'message',
  unmute: 'message',
  kick: 'logout',
  ban: 'ban',
  unban: 'check',
  teleport: 'location',
  heal: 'sparkle',
  freeze: 'pause',
  unfreeze: 'play',
  kill: 'close',
  strip: 'trash',
  revive: 'sparkle',
  slay: 'close',
  respawn: 'restart',
  note: 'edit',
}

export type ServerAction = { id: string; label: string; hint: string; icon: IconRole; cmd: string }

export function serverActions(game: AdminGame): ServerAction[] {
  if (game === 'rust')
    return [
      { id: 'save', label: 'Save the world', hint: 'Writes the map to disk now', icon: 'disk', cmd: 'server.save' },
      { id: 'airdrop', label: 'Call an airdrop', hint: 'A plane drops a supply crate', icon: 'download', cmd: 'supply.call' },
      { id: 'heli', label: 'Send the patrol helicopter', hint: 'Flies over the busiest monuments', icon: 'startup', cmd: 'heli.call' },
      { id: 'cargo', label: 'Spawn the cargo ship', hint: 'Sails around the island for 50 minutes', icon: 'network', cmd: 'spawn cargoshiptest' },
      { id: 'day', label: 'Make it day', hint: 'Sets the clock to 10:00', icon: 'sun', cmd: 'env.time 10' },
    ]
  if (game === 'fivem')
    return [
      { id: 'announce', label: 'Restart warning', hint: 'Tells everyone the city restarts in 5 minutes', icon: 'megaphone', cmd: 'txaBroadcast "City restart in 5 minutes"' },
      { id: 'cars', label: 'Clear empty vehicles', hint: 'Removes cars nobody is sitting in', icon: 'trash', cmd: 'dv_all' },
      { id: 'weather', label: 'Clear the weather', hint: 'Sets weather to EXTRASUNNY', icon: 'sun', cmd: 'weather EXTRASUNNY' },
      { id: 'day', label: 'Make it noon', hint: 'Sets the clock to 12:00', icon: 'clock', cmd: 'time 12 0' },
    ]
  if (game === 'gmod')
    return [
      { id: 'cleanup', label: 'Clean up props', hint: 'Removes every prop on the map', icon: 'trash', cmd: 'ulx cleanup' },
      { id: 'lockdown', label: 'End the lockdown', hint: 'Lifts a lockdown the mayor started', icon: 'lock', cmd: 'rp_unlockdown' },
      { id: 'save', label: 'Save player data', hint: 'Writes wallets and jobs to the database', icon: 'disk', cmd: 'darkrp_savedata' },
    ]
  return [
    { id: 'save', label: 'Save the world', hint: 'Writes every chunk to disk', icon: 'disk', cmd: 'save-all' },
    { id: 'day', label: 'Make it day', hint: 'Sets the time to morning', icon: 'sun', cmd: 'time set day' },
    { id: 'clear', label: 'Clear the weather', hint: 'Stops rain and storms', icon: 'cloud', cmd: 'weather clear' },
  ]
}

export const gameOf = (g: string): AdminGame | null => (g === 'rust' || g === 'fivem' || g === 'gmod' ? g : g === 'minecraft' ? 'minecraft' : null)

export function since(at: number) {
  const m = Math.max(0, Math.round((now() - at) / MIN))
  if (m < 1) return 'Just now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.floor(m / 60)} h ago`
  if (m < 2880) return 'Yesterday'
  return `${Math.floor(m / 1440)} days ago`
}

export function until(b: Ban) {
  if (b.until === null) return 'Forever'
  const m = Math.round((b.until - now()) / MIN)
  if (m <= 0) return 'Ended'
  if (m < 60) return `${m} min left`
  if (m < 1440) return `${Math.floor(m / 60)} h left`
  return `${Math.ceil(m / 1440)} days left`
}

export const playtime = (min: number) => (min < 60 ? `${min}m` : `${Math.floor(min / 60)}h ${min % 60}m`)

export function grid(u: number, v: number, size = 4250) {
  const cells = Math.floor(size / 146.3)
  const col = Math.min(cells - 1, Math.floor(u * cells))
  const row = Math.min(cells - 1, Math.floor(v * cells))
  const letters = col < 26 ? String.fromCharCode(65 + col) : 'A' + String.fromCharCode(65 + col - 26)
  return `${letters}${row}`
}

export const mapSizes: Record<AdminGame, number> = { minecraft: 3072, rust: 4250, fivem: 8000, gmod: 2048 }

export const mapSize = (st: { game: AdminGame; size?: number }) => st.size ?? mapSizes[st.game]

export function sizeFor(points: { x: number; z: number }[], least: number) {
  const far = Math.max(0, ...points.flatMap((p) => [Math.abs(p.x), Math.abs(p.z)]))
  return Math.max(least, Math.ceil((far * 2.2) / 1024) * 1024)
}

export function toUV(game: AdminGame, x: number, z: number, size = mapSizes[game]) {
  return { u: x / size + 0.5, v: game === 'minecraft' ? z / size + 0.5 : 0.5 - z / size }
}

export function worldPos(game: AdminGame, u: number, v: number, size = mapSizes[game]) {
  if (game === 'minecraft') return { x: Math.round((u - 0.5) * size), z: Math.round((v - 0.5) * size) }
  return { x: Math.round((u - 0.5) * size), z: Math.round((0.5 - v) * size) }
}

export type Values = { reason?: string; text?: string; duration?: number; target?: string; chat?: boolean; voice?: boolean; u?: number; v?: number; inputs?: Record<string, unknown> }
