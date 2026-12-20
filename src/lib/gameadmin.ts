import { reactive } from 'vue'
import type { IconRole } from '../components/Ico.vue'
import { servers } from './app/data'
import { players as mcRoster } from './data'
import { send, state as mock } from './mock'
import { toast } from './toast'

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
}

export type ActionId = 'message' | 'warn' | 'mute' | 'unmute' | 'kick' | 'ban' | 'unban' | 'teleport' | 'heal' | 'freeze' | 'unfreeze' | 'kill' | 'strip' | 'revive' | 'slay' | 'respawn' | 'note'

export type Field = 'reason' | 'text' | 'duration' | 'target' | 'channels'

export type ActionDef = { id: ActionId; label: string; icon: IconRole; group: 'Talk' | 'Moderate' | 'In game'; fields: Field[]; danger?: boolean; verb: string }

export type LogEntry = { id: number; at: number; action: ActionId; player: string; playerId: string; by: string; reason?: string; detail?: string }
export type Ban = { id: number; playerId: string; name: string; ident: string; reason: string; by: string; at: number; until: number | null }
export type PNote = { id: number; playerId: string; kind: 'note' | 'warning' | 'watch'; body: string; by: string; at: number }
export type Broadcast = { id: number; message: string; every: number }
export type Place = { id: string; name: string; u: number; v: number; kind?: 'monument' | 'water' | 'spawn' | 'town' }

export type AdminState = { game: AdminGame; players: GPlayer[]; bans: Ban[]; log: LogEntry[]; notes: PNote[]; broadcasts: Broadcast[]; places: Place[] }

const MIN = 60_000
const now = () => Date.now()
let uid = 1000

export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let x = Math.imul(s ^ (s >>> 15), 1 | s)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function hash2(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function vnoise(x: number, y: number, seed: number) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy, seed)
  const b = hash2(ix + 1, iy, seed)
  const c = hash2(ix, iy + 1, seed)
  const d = hash2(ix + 1, iy + 1, seed)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

export function fbm(x: number, y: number, seed: number, oct = 5) {
  let v = 0
  let amp = 0.5
  let f = 1
  let norm = 0
  for (let i = 0; i < oct; i++) {
    v += vnoise(x * f, y * f, seed + i * 17) * amp
    norm += amp
    amp *= 0.5
    f *= 2
  }
  return v / norm
}

export const SEA = 0.14

export function rustHeight(u: number, v: number, seed: number) {
  const n = fbm(u * 3.2, v * 3.2, seed)
  const warp = fbm(u * 2 + 9, v * 2 + 3, seed + 5, 3)
  const dx = u - 0.5
  const dy = v - 0.5
  const d = Math.sqrt(dx * dx + dy * dy) + (warp - 0.5) * 0.24
  const t = Math.min(1, Math.max(0, (d - 0.31) / 0.17))
  const base = 1 - t * t * (3 - 2 * t)
  return base * (0.3 + n * 0.9) - 0.04
}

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

const pools: Record<Exclude<AdminGame, 'minecraft'>, string[]> = {
  rust: ['Gravel', 'nightowl', 'Bandit_Bob', 'Kestrel', 'rad_town_rat', 'Sully', 'Whisper', 'Corvo', 'frostbyte', 'Mr. Hatchet', 'oilrig_andy', 'Pixel', 'Juno', 'Dusty', 'Garrote', 'beanie', 'Vex', 'ScrapLord', 'Otter', 'Wren', 'hazmat_hal', 'Kilo', 'Marrow', 'tinman', 'Rook', 'sable', 'Dingo', 'Moth', 'quill', 'Gunnar', 'Ivy', 'Tusk', 'Piper', 'zed', 'Bolt', 'Fennec', 'Haze', 'Nyx', 'Rourke', 'salt', 'Brine', 'Ash', 'Lark'],
  fivem: ['Tony_Russo', 'Mia Vance', 'Dex Cartwright', 'Lola Reyes', 'Cyrus Holt', 'Kenji Ito', 'Ruby Marsh', 'Otis Bell', 'Nadia Cole', 'Frankie Lowe', 'Ivan Petrov', 'June Park', 'Marco Silva', 'Leah Stone', 'Rico Diaz', 'Hank Moody', 'Sasha Grey', 'Vince Kale', 'Tess Monroe', 'Abe Turner', 'Gina Rossi', 'Wes Harlan', 'Priya Shah', 'Duke Ellis', 'Carla Nunez', 'Benny Yu', 'Rosa Vega', 'Theo Marsh', 'Lucy Fox', 'Omar Haddad', 'Kit Walker', 'Elle Brooks', 'Max Ford', 'Nina Lark', 'Saul Price', 'Ivy Chen', 'Jace Cole', 'Mara Quinn', 'Ray Dunn', 'Zoe Hart', 'Gus Webb', 'Lena Roth', 'Cal Young', 'Dora Kim', 'Finn Shaw', 'Tara Bell', 'Hugo Lane', 'Remy Cross', 'Sol Ortiz', 'Ada Moss'],
  gmod: ['Gravel', 'Officer Dibble', 'xX_Sn1per_Xx', 'Mayor McCheese', 'Hobo Joe', 'gunrunner', 'Medic Mae', 'propking', 'Lt. Briggs', 'Slick', 'Tobias', 'brick', 'NoobMaster', 'Dr. Kleiner', 'Fizz', 'Gman', 'Pip', 'Moxie', 'Clyde', 'Rex', 'Buttons', 'Hector', 'Wanda', 'Juggernaut', 'Nibbles', 'Ziggy', 'Penny', 'Big Tony', 'Sprocket', 'Lou', 'Vinnie', 'Marge', 'Cooper', 'Echo', 'Taz', 'Willow', 'Rusty', 'Dot', 'Ace', 'Banjo'],
}

const jobs = {
  fivem: ['Police', 'EMS', 'Mechanic', 'Taxi', 'Unemployed', 'Lawyer', 'Ballas', 'Vagos', 'Real estate', 'Trucker'],
  gmod: ['Citizen', 'Civil Protection', 'Gangster', 'Gun Dealer', 'Medic', 'Hobo', 'Mayor', 'Thief', 'Mob Boss'],
}

const held = ['Assault Rifle', 'Hatchet', 'Hammer', 'Bolt Action Rifle', 'Thompson', 'Rock', 'Building Plan', 'Medical Syringe', 'Crossbow', 'Pickaxe', 'Torch', 'Custom SMG']

const hex = (r: () => number, n: number) => Array.from({ length: n }, () => Math.floor(r() * 16).toString(16)).join('')
const digits = (r: () => number, n: number) => Array.from({ length: n }, () => Math.floor(r() * 10)).join('')

function idents(game: AdminGame, r: () => number): Ident[] {
  const steam64 = `7656119${8 + Math.floor(r() * 2)}${digits(r, 9)}`
  if (game === 'rust') return [{ label: 'SteamID', value: steam64 }]
  if (game === 'gmod') return [{ label: 'SteamID', value: `STEAM_0:${Math.floor(r() * 2)}:${digits(r, 8)}` }, { label: 'SteamID64', value: steam64 }]
  const out: Ident[] = [{ label: 'License', value: `license:${hex(r, 40)}` }, { label: 'Discord', value: `discord:${digits(r, 18)}` }]
  if (r() > 0.35) out.push({ label: 'Steam', value: `steam:11000010${hex(r, 7)}` })
  out.push({ label: 'FiveM', value: `fivem:${digits(r, 6)}` })
  return out
}

function onLand(r: () => number, seed: number) {
  for (let i = 0; i < 400; i++) {
    const u = 0.12 + r() * 0.76
    const v = 0.12 + r() * 0.76
    if (rustHeight(u, v, seed) > SEA + 0.04) return { u, v }
  }
  return { u: 0.5, v: 0.5 }
}

function nearLand(u: number, v: number, seed: number) {
  if (rustHeight(u, v, seed) > SEA + 0.05) return { u, v }
  for (let rad = 0.01; rad < 0.3; rad += 0.01)
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      const x = u + Math.cos(a) * rad
      const y = v + Math.sin(a) * rad
      if (rustHeight(x, y, seed) > SEA + 0.05) return { u: x, v: y }
    }
  return { u, v }
}

const rustMonuments: [string, number, number][] = [
  ['Launch Site', 0.32, 0.3],
  ['Airfield', 0.62, 0.36],
  ['Military Tunnels', 0.4, 0.62],
  ['Power Plant', 0.66, 0.6],
  ['Train Yard', 0.52, 0.46],
  ['Water Treatment', 0.3, 0.48],
  ['The Dome', 0.56, 0.72],
  ['Harbor', 0.22, 0.6],
  ['Outpost', 0.46, 0.3],
  ['Bandit Camp', 0.7, 0.46],
  ['Satellite Dish', 0.38, 0.78],
  ['Lighthouse', 0.78, 0.66],
  ['Sewer Branch', 0.6, 0.24],
  ['Gas Station', 0.46, 0.54],
]

function buildRust(seed: number) {
  const places: Place[] = rustMonuments.map(([name, u, v], i) => ({ id: `m${i}`, name, ...nearLand(u, v, seed), kind: 'monument' }))
  places.push({ id: 'oil-large', name: 'Large Oil Rig', u: 0.9, v: 0.2, kind: 'water' }, { id: 'oil-small', name: 'Small Oil Rig', u: 0.1, v: 0.84, kind: 'water' })
  return places
}

const fivemPlaces: Place[] = [
  { id: 'mrpd', name: 'Mission Row PD', u: 0.55, v: 0.72, kind: 'town' },
  { id: 'pillbox', name: 'Pillbox Hospital', u: 0.58, v: 0.69, kind: 'town' },
  { id: 'legion', name: 'Legion Square', u: 0.53, v: 0.7, kind: 'town' },
  { id: 'airport', name: 'LSIA', u: 0.42, v: 0.86, kind: 'town' },
  { id: 'sandy', name: 'Sandy Shores', u: 0.62, v: 0.36, kind: 'town' },
  { id: 'paleto', name: 'Paleto Bay', u: 0.38, v: 0.1, kind: 'town' },
]

const gmodPlaces: Place[] = [
  { id: 'spawn', name: 'Spawn', u: 0.5, v: 0.5, kind: 'spawn' },
  { id: 'pd', name: 'Police station', u: 0.3, v: 0.4, kind: 'town' },
  { id: 'hall', name: 'City hall', u: 0.62, v: 0.36, kind: 'town' },
  { id: 'subs', name: 'Subway', u: 0.45, v: 0.7, kind: 'town' },
]

export const mcPlaces: (Place & { world: McWorld })[] = [
  { id: 'spawn', name: 'Spawn', u: 0.5, v: 0.5, kind: 'spawn', world: 'overworld' },
  { id: 'town', name: 'Juniper town', u: 0.58, v: 0.44, kind: 'town', world: 'overworld' },
  { id: 'market', name: 'Market street', u: 0.46, v: 0.56, kind: 'town', world: 'overworld' },
  { id: 'farms', name: 'Iron farm', u: 0.36, v: 0.38, kind: 'town', world: 'overworld' },
  { id: 'portal', name: 'Nether hub', u: 0.5, v: 0.5, kind: 'spawn', world: 'nether' },
  { id: 'fortress', name: 'Fortress', u: 0.34, v: 0.62, kind: 'town', world: 'nether' },
  { id: 'end', name: 'Main island', u: 0.5, v: 0.5, kind: 'spawn', world: 'end' },
]

const staff = ['luckyz', 'mara', 'kestrel']
const reasons = {
  ban: ['Cheating (aimbot)', 'ESP and wallhacks', 'Racist chat', 'Ban evasion', 'Exploiting a map glitch', 'RDM after warnings'],
  kick: ['AFK at a monument', 'Mic spam', 'Too high ping', 'Name breaks the rules'],
  warn: ['Spamming chat', 'Toxic in voice', 'Fail RP', 'Prop blocking'],
}

function build(serverId: string, game: Exclude<AdminGame, 'minecraft'>): AdminState {
  const seedNum = [...serverId].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)
  const r = seeded(seedNum)
  const sv = servers.find((s) => s.id === serverId)
  const mapSeed = 1847382
  const online = Math.min(pools[game].length, sv?.players || 12)
  const pool = pools[game]
  const players: GPlayer[] = pool.map((name, i) => {
    const pos = game === 'rust' ? onLand(r, mapSeed) : { u: 0.15 + r() * 0.7, v: 0.15 + r() * 0.75 }
    return {
      id: `${serverId}-${i}`,
      name,
      ids: idents(game, r),
      ip: `${Math.floor(r() * 200) + 20}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}`,
      ping: Math.round(18 + r() * r() * 160),
      session: Math.round(4 + r() * 220),
      hours: Math.round(2 + r() * r() * 900),
      first: Math.round(1 + r() * 180),
      online: i < online,
      admin: i === 0,
      warnings: r() > 0.8 ? 1 + Math.floor(r() * 2) : 0,
      muted: r() > 0.93,
      watched: r() > 0.9,
      sleeping: game === 'rust' && i >= online && r() > 0.3,
      job: game === 'rust' ? undefined : jobs[game][Math.floor(r() * jobs[game].length)],
      team: game === 'rust' && r() > 0.55 ? `Team ${1 + Math.floor(r() * 6)}` : undefined,
      held: game === 'rust' ? held[Math.floor(r() * held.length)] : undefined,
      health: Math.round(35 + r() * 65),
      ...pos,
    }
  })
  const offline = players.filter((p) => !p.online)
  const banned = offline.slice(-3)
  const bans: Ban[] = banned.map((p, i) => {
    const at = now() - (i * 3 + 1) * 1440 * MIN - Math.floor(r() * 600) * MIN
    const len = [0, 10080, 43200][i]
    return { id: uid++, playerId: p.id, name: p.name, ident: p.ids[0].value, reason: reasons.ban[i * 2 % reasons.ban.length], by: staff[i % staff.length], at, until: len ? at + len * MIN : null }
  })
  const log: LogEntry[] = []
  bans.forEach((b) => log.push({ id: uid++, at: b.at, action: 'ban', player: b.name, playerId: b.playerId, by: b.by, reason: b.reason, detail: b.until ? durations.find((d) => d.value === Math.round((b.until! - b.at) / MIN))?.label : 'Forever' }))
  players
    .filter((p) => p.warnings)
    .forEach((p, i) => log.push({ id: uid++, at: now() - (30 + i * 190) * MIN, action: 'warn', player: p.name, playerId: p.id, by: staff[i % 3], reason: reasons.warn[i % reasons.warn.length] }))
  players
    .filter((p) => p.muted)
    .forEach((p, i) => log.push({ id: uid++, at: now() - (12 + i * 40) * MIN, action: 'mute', player: p.name, playerId: p.id, by: staff[(i + 1) % 3], reason: 'Mic spam', detail: '1 hour' }))
  for (let i = 0; i < 4; i++) {
    const p = offline[i]
    if (p) log.push({ id: uid++, at: now() - (90 + i * 700) * MIN, action: 'kick', player: p.name, playerId: p.id, by: staff[i % 3], reason: reasons.kick[i] })
  }
  log.sort((a, b) => b.at - a.at)
  const notes: PNote[] = players
    .filter((p) => p.watched)
    .map((p, i) => ({ id: uid++, playerId: p.id, kind: 'watch', body: ['Odd recoil on clips, check demos', 'Alt of a banned account?', 'Reported by three players today'][i % 3], by: staff[i % 3], at: now() - (200 + i * 900) * MIN }))
  const broadcasts: Broadcast[] = [{ id: uid++, message: game === 'fivem' ? 'Read the rules at lsrp.gg/rules before you RP.' : 'Join our Discord: discord.gg/examplesmp', every: 30 }]
  if (game === 'rust') broadcasts.push({ id: uid++, message: 'Map wipe every Thursday at 19:00.', every: 60 })
  const places = game === 'rust' ? buildRust(mapSeed) : game === 'fivem' ? fivemPlaces : gmodPlaces
  return { game, players, bans, log, notes, broadcasts, places }
}

const store = reactive<Record<string, AdminState>>({})

export const gameOf = (g: string): AdminGame | null => (g === 'rust' || g === 'fivem' || g === 'gmod' ? g : g === 'minecraft' ? 'minecraft' : null)

export function adminFor(serverId: string, game: string): AdminState {
  if (!store[serverId]) {
    const g = gameOf(game)
    if (g && g !== 'minecraft') store[serverId] = build(serverId, g)
    else store[serverId] = { game: 'minecraft', players: [], bans: [], log: [], notes: [], broadcasts: [], places: mcPlaces }
  }
  return store[serverId]
}

export const me = 'luckyz'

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

export function worldPos(game: AdminGame, u: number, v: number) {
  if (game === 'minecraft') return { x: Math.round((u - 0.5) * 3072), z: Math.round((v - 0.5) * 3072) }
  const size = game === 'rust' ? 4250 : game === 'fivem' ? 8000 : 2048
  return { x: Math.round((u - 0.5) * size), z: Math.round((0.5 - v) * size) }
}

export type Values = { reason?: string; text?: string; duration?: number; target?: string; chat?: boolean; voice?: boolean; u?: number; v?: number }

const q = (s: string) => `"${s.replace(/"/g, '')}"`

function command(game: AdminGame, a: ActionId, p: GPlayer, val: Values, where?: { x: number; z: number }): string {
  const reason = val.reason?.trim() || ''
  const mins = val.duration ?? 0
  const id = p.ids[0]?.value ?? p.name
  if (game === 'minecraft') {
    const m: Partial<Record<ActionId, string>> = {
      message: `tell ${p.name} ${val.text}`,
      kick: `kick ${p.name} ${reason}`,
      ban: `ban ${p.name} ${reason}`,
      unban: `pardon ${p.name}`,
      teleport: `tp ${p.name} ${where?.x ?? 0} 80 ${where?.z ?? 0}`,
      heal: `effect give ${p.name} minecraft:instant_health 1 10`,
    }
    return m[a] ?? `say ${a} ${p.name}`
  }
  if (game === 'rust') {
    const m: Partial<Record<ActionId, string>> = {
      message: `say ${q(`@${p.name} ${val.text}`)}`,
      warn: `say ${q(`${p.name}, warning: ${reason}`)}`,
      mute: `mute ${id}`,
      unmute: `unmute ${id}`,
      kick: `kick ${q(p.name)} ${q(reason)}`,
      ban: `banid ${id} ${q(p.name)} ${q(reason)} ${mins ? Math.round(mins / 60) : -1}`,
      unban: `unban ${id}`,
      teleport: `teleportpos "${where?.x ?? 0},60,${where?.z ?? 0}" ${q(p.name)}`,
      heal: `heal ${q(p.name)}`,
      freeze: `freeze ${q(p.name)}`,
      unfreeze: `unfreeze ${q(p.name)}`,
      kill: `kill ${q(p.name)}`,
      strip: `inventory.clear ${q(p.name)}`,
    }
    return m[a] ?? a
  }
  if (game === 'fivem') {
    const sid = p.id.split('-')[1]
    const m: Partial<Record<ActionId, string>> = {
      message: `txaSendDM ${sid} ${q(val.text ?? '')}`,
      warn: `txaWarnID ${sid} ${q(reason)}`,
      mute: `mute ${sid}`,
      unmute: `unmute ${sid}`,
      kick: `txaKickID ${sid} ${q(reason)}`,
      ban: `txaBan ${id} ${mins ? `${Math.round(mins / 60)}h` : 'perm'} ${q(reason)}`,
      unban: `txaUnban ${id}`,
      teleport: `tp ${sid} ${where?.x ?? 0} ${where?.z ?? 0} 30`,
      revive: `revive ${sid}`,
      heal: `heal ${sid}`,
      freeze: `freeze ${sid}`,
      unfreeze: `freeze ${sid}`,
    }
    return m[a] ?? a
  }
  const m: Partial<Record<ActionId, string>> = {
    message: `ulx psay ${q(p.name)} ${val.text}`,
    warn: `ulx warn ${q(p.name)} ${q(reason)}`,
    mute: `ulx ${val.voice && !val.chat ? 'gag' : 'mute'} ${q(p.name)}`,
    unmute: `ulx unmute ${q(p.name)}`,
    kick: `ulx kick ${q(p.name)} ${q(reason)}`,
    ban: `ulx banid ${p.ids[0].value} ${mins} ${q(reason)}`,
    unban: `ulx unban ${p.ids[0].value}`,
    teleport: `ulx send ${q(p.name)} ${q(val.target ?? '')}`,
    freeze: `ulx freeze ${q(p.name)}`,
    unfreeze: `ulx unfreeze ${q(p.name)}`,
    slay: `ulx slay ${q(p.name)}`,
    respawn: `ulx respawn ${q(p.name)}`,
  }
  return m[a] ?? a
}

export function targetsFor(s: AdminState, p: GPlayer, mcWorld?: McWorld) {
  const ppl = s.game === 'minecraft' ? [] : s.players.filter((x) => x.online && x.id !== p.id).map((x) => ({ value: `p:${x.id}`, label: x.name, group: 'Players' }))
  const pl = (s.game === 'minecraft' ? mcPlaces.filter((x) => x.world === (mcWorld ?? 'overworld')) : s.places).map((x) => ({ value: `m:${x.id}`, label: x.name, group: s.game === 'rust' ? 'Monuments' : 'Places' }))
  return [...pl, ...ppl]
}

export function resolveTarget(s: AdminState, t: string | undefined, val: Values) {
  if (val.u !== undefined && val.v !== undefined && (!t || t === 'point')) return { u: val.u, v: val.v, label: 'the spot you picked' }
  if (!t) return null
  const [kind, id] = t.split(':')
  if (kind === 'p') {
    const x = s.players.find((p) => p.id === id)
    return x ? { u: x.u, v: x.v, label: x.name } : null
  }
  const pl = [...s.places, ...mcPlaces].find((p) => p.id === id)
  return pl ? { u: pl.u, v: pl.v, label: pl.name } : null
}

export function run(s: AdminState, a: ActionId, p: GPlayer, val: Values = {}) {
  const dest = a === 'teleport' ? resolveTarget(s, val.target, val) : null
  const where = dest ? worldPos(s.game, dest.u, dest.v) : undefined
  send(command(s.game, a, p, val, where))
  const reason = val.reason?.trim() || undefined
  const dur = durations.find((d) => d.value === (val.duration ?? 0))?.label
  let detail: string | undefined
  if (a === 'ban') {
    s.bans.unshift({ id: uid++, playerId: p.id, name: p.name, ident: p.ids[0]?.value ?? p.name, reason: reason ?? 'No reason given', by: me, at: now(), until: val.duration ? now() + val.duration * MIN : null })
    p.online = false
    detail = dur
  }
  if (s.game === 'minecraft' && (a === 'kick' || a === 'ban')) {
    mock.online = mock.online.filter((n) => n !== p.name)
    const r = mcRoster.find((x) => x.name === p.name)
    if (r && a === 'ban') r.banned = reason ?? 'Banned by an operator'
  }
  if (s.game === 'minecraft' && a === 'unban') {
    const r = mcRoster.find((x) => x.name === p.name)
    if (r) r.banned = undefined
  }
  if (a === 'unban') s.bans.splice(0, s.bans.length, ...s.bans.filter((b) => b.playerId !== p.id))
  if (a === 'kick') p.online = false
  if (a === 'warn') p.warnings++
  if (a === 'mute') {
    p.muted = true
    detail = [s.game === 'fivem' ? 'voice' : [val.chat !== false && 'chat', val.voice && 'voice'].filter(Boolean).join(' and '), dur?.toLowerCase()].filter(Boolean).join(', ')
  }
  if (a === 'unmute') p.muted = false
  if (a === 'freeze') p.frozen = true
  if (a === 'unfreeze') p.frozen = false
  if (a === 'heal' || a === 'revive') p.health = 100
  if ((a === 'kill' || a === 'slay') && s.game !== 'minecraft') p.health = 0
  if (a === 'respawn') p.health = 100
  if (a === 'teleport' && dest) {
    p.u = dest.u
    p.v = dest.v
    detail = `to ${dest.label}`
  }
  if (a === 'message') detail = val.text
  if (a === 'warn' && reason) s.notes.unshift({ id: uid++, playerId: p.id, kind: 'warning', body: reason, by: me, at: now() })
  s.log.unshift({ id: uid++, at: now(), action: a, player: p.name, playerId: p.id, by: me, reason, detail })
  const title: Partial<Record<ActionId, string>> = {
    message: `Sent to ${p.name}`,
    warn: `Warned ${p.name}`,
    mute: `Muted ${p.name}`,
    unmute: `Unmuted ${p.name}`,
    kick: `Kicked ${p.name}`,
    ban: `Banned ${p.name}`,
    unban: `Unbanned ${p.name}`,
    teleport: `Teleported ${p.name}`,
    heal: `Healed ${p.name}`,
    freeze: `Froze ${p.name}`,
    unfreeze: `${p.name} can move again`,
    kill: `Killed ${p.name}`,
    strip: `Cleared ${p.name}'s inventory`,
    revive: `Revived ${p.name}`,
    slay: `Slayed ${p.name}`,
    respawn: `Respawned ${p.name}`,
  }
  const body: Partial<Record<ActionId, string>> = {
    ban: dur === 'Forever' ? 'They can not join again.' : `They can join again in ${dur?.toLowerCase()}.`,
    kick: 'They can join again straight away.',
    warn: `That makes ${p.warnings} ${p.warnings === 1 ? 'warning' : 'warnings'}.`,
    teleport: detail ? `Moved ${detail}.` : undefined,
  }
  const undo = a === 'ban' ? { label: 'Undo', run: () => run(s, 'unban', p) } : a === 'mute' ? { label: 'Undo', run: () => run(s, 'unmute', p) } : undefined
  toast({ title: title[a] ?? `${a} ${p.name}`, body: body[a], tone: a === 'ban' || a === 'kick' ? 'info' : undefined, action: undo })
}

export function addNote(s: AdminState, p: GPlayer, kind: PNote['kind'], body: string) {
  s.notes.unshift({ id: uid++, playerId: p.id, kind, body, by: me, at: now() })
  if (kind === 'watch') p.watched = true
  if (kind === 'warning') p.warnings++
  s.log.unshift({ id: uid++, at: now(), action: 'note', player: p.name, playerId: p.id, by: me, detail: body })
}

export function removeNote(s: AdminState, n: PNote) {
  const i = s.notes.indexOf(n)
  if (i < 0) return
  s.notes.splice(i, 1)
  toast({ title: 'Note removed', action: { label: 'Undo', run: () => s.notes.splice(i, 0, n) } })
}

export function banIdent(s: AdminState, ident: string, name: string, reason: string, duration: number) {
  const p = s.players.find((x) => x.ids.some((i) => i.value === ident))
  if (p) return run(s, 'ban', p, { reason, duration })
  const id = `ext-${uid++}`
  s.bans.unshift({ id: uid++, playerId: id, name: name || ident, ident, reason: reason || 'No reason given', by: me, at: now(), until: duration ? now() + duration * MIN : null })
  s.log.unshift({ id: uid++, at: now(), action: 'ban', player: name || ident, playerId: id, by: me, reason: reason || undefined, detail: durations.find((d) => d.value === duration)?.label })
  send(s.game === 'rust' ? `banid ${ident} ${q(name)} ${q(reason)}` : s.game === 'fivem' ? `txaBan ${ident} ${q(reason)}` : `ulx banid ${ident} ${duration} ${q(reason)}`)
  toast({ title: `Banned ${name || 'that ID'}`, body: 'They are blocked the next time they try to join.', tone: 'info' })
}

export function unbanRow(s: AdminState, b: Ban) {
  const i = s.bans.indexOf(b)
  if (i < 0) return
  s.bans.splice(i, 1)
  s.log.unshift({ id: uid++, at: now(), action: 'unban', player: b.name, playerId: b.playerId, by: me })
  send(s.game === 'rust' ? `unban ${b.ident}` : s.game === 'fivem' ? `txaUnban ${b.ident}` : `ulx unban ${b.ident}`)
  toast({ title: `Unbanned ${b.name}`, body: 'They can join again.', action: { label: 'Undo', run: () => s.bans.splice(i, 0, b) } })
}

export function drift(s: AdminState) {
  const seed = 1847382
  for (const p of s.players) {
    if (!p.online || p.frozen || p.health === 0) continue
    const a = Math.random() * Math.PI * 2
    const step = 0.003 + Math.random() * 0.004
    const u = p.u + Math.cos(a) * step
    const v = p.v + Math.sin(a) * step
    if (u < 0.04 || u > 0.96 || v < 0.04 || v > 0.96) continue
    if (s.game === 'rust' && rustHeight(u, v, seed) <= SEA + 0.02) continue
    p.u = u
    p.v = v
    p.ping = Math.max(8, Math.min(300, p.ping + Math.round((Math.random() - 0.5) * 8)))
  }
}

export function syncMinecraft(s: AdminState) {
  for (const p of s.players) p.online = mock.online.includes(p.name)
  mock.online.forEach((name) => {
    if (s.players.some((p) => p.name === name)) return
    const h = [...name].reduce((a, c) => a * 33 + c.charCodeAt(0), 5381) >>> 0
    const r = seeded(h)
    const roster = mcRoster.find((x) => x.name === name)
    const world: McWorld = r() > 0.82 ? 'nether' : 'overworld'
    s.players.push({
      id: `mc-${name}`,
      name,
      ids: [{ label: 'UUID', value: `${hex(r, 8)}-${hex(r, 4)}-4${hex(r, 3)}-a${hex(r, 3)}-${hex(r, 12)}` }],
      ip: `${Math.floor(r() * 200) + 20}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}`,
      ping: Math.round(20 + r() * 90),
      session: Math.round(5 + r() * 160),
      hours: roster?.hours ?? 1,
      first: roster?.first ?? 0,
      online: true,
      admin: roster?.op,
      warnings: 0,
      health: Math.round(10 + r() * 10),
      u: 0.38 + r() * 0.26,
      v: 0.38 + r() * 0.26,
      world,
    })
  })
}
