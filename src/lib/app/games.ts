import { reactive, shallowReactive } from 'vue'
import type { IconRole } from '../icon-data'
import { api } from '../api/client'
import type { GameInfo, GameKind } from '../api/contract'

export type GameId = string

export type Software = { id: string; name: string; desc: string; loader?: string; img?: string }

export type Game = {
  id: GameId
  name: string
  short: string
  img: string
  icon?: IconRole
  kind?: GameKind
  round?: boolean
  port?: number
  proto?: 'TCP' | 'UDP'
  srv?: boolean
  eula?: boolean
  memory: number
  cpu: number
  disk: number
  software: Software[]
}

const base = import.meta.env.BASE_URL
export const gameImg = (file: string) => `${base}games/${file}`

const known: Game[] = [
  {
    id: 'minecraft',
    name: 'Minecraft',
    short: 'Java Edition',
    img: gameImg('minecraft.png'),
    port: 25565,
    proto: 'TCP',
    srv: true,
    eula: true,
    memory: 6,
    cpu: 3,
    disk: 25,
    software: [
      { id: 'paper', name: 'Paper', desc: 'Fast and stable, runs Bukkit plugins', loader: 'paper' },
      { id: 'purpur', name: 'Purpur', desc: 'Paper with hundreds of extra options', loader: 'purpur' },
      { id: 'folia', name: 'Folia', desc: 'Spreads the world over many cores', loader: 'folia' },
      { id: 'fabric', name: 'Fabric', desc: 'Light and quick to update, for mods', loader: 'fabric' },
      { id: 'quilt', name: 'Quilt', desc: 'Runs Fabric mods with more tooling', loader: 'quilt' },
      { id: 'neoforge', name: 'NeoForge', desc: 'The home of big modern modpacks', loader: 'neoforge' },
      { id: 'forge', name: 'Forge', desc: 'Older modpacks and classic mods', loader: 'forge' },
      { id: 'vanilla', name: 'Vanilla', desc: 'The official server, nothing added', img: gameImg('minecraft.png') },
      { id: 'velocity', name: 'Velocity', desc: 'A proxy that links servers together', loader: 'velocity' },
    ],
  },
  {
    id: 'bedrock',
    name: 'Minecraft',
    short: 'Bedrock Edition',
    img: gameImg('bedrock.png'),
    port: 19132,
    proto: 'UDP',
    eula: true,
    memory: 3,
    cpu: 2,
    disk: 10,
    software: [
      { id: 'bds', name: 'Bedrock server', desc: 'The official server from Mojang' },
      { id: 'pocketmine', name: 'PocketMine-MP', desc: 'Runs PHP plugins on Bedrock' },
    ],
  },
  {
    id: 'rust',
    name: 'Rust',
    short: 'Facepunch',
    img: gameImg('rust.png'),
    round: true,
    port: 28015,
    proto: 'UDP',
    memory: 12,
    cpu: 4,
    disk: 40,
    software: [
      { id: 'rust-vanilla', name: 'Vanilla', desc: 'Listed as vanilla in the server browser' },
      { id: 'oxide', name: 'Oxide (uMod)', desc: 'The classic plugin framework' },
      { id: 'carbon', name: 'Carbon', desc: 'A faster framework that runs Oxide plugins' },
    ],
  },
  {
    id: 'fivem',
    name: 'FiveM',
    short: 'GTA V roleplay',
    img: gameImg('fivem.svg'),
    port: 30120,
    proto: 'TCP',
    memory: 6,
    cpu: 3,
    disk: 30,
    software: [
      { id: 'txadmin', name: 'txAdmin', desc: 'The standard setup, with a web admin and recipes' },
      { id: 'fxserver', name: 'Plain FXServer', desc: 'Just the server, you bring server.cfg' },
    ],
  },
  {
    id: 'valheim',
    name: 'Valheim',
    short: 'Iron Gate',
    img: gameImg('valheim.png'),
    round: true,
    port: 2456,
    proto: 'UDP',
    memory: 4,
    cpu: 2,
    disk: 10,
    software: [
      { id: 'valheim-vanilla', name: 'Vanilla', desc: 'Crossplay with Xbox and Game Pass' },
      { id: 'bepinex', name: 'BepInEx', desc: 'Load mods from Thunderstore' },
    ],
  },
  {
    id: 'terraria',
    name: 'Terraria',
    short: 'Re-Logic',
    img: gameImg('terraria.png'),
    port: 7777,
    proto: 'TCP',
    memory: 2,
    cpu: 1,
    disk: 5,
    software: [
      { id: 'terraria-vanilla', name: 'Vanilla', desc: 'The official dedicated server' },
      { id: 'tmodloader', name: 'tModLoader', desc: 'Mods from the Steam Workshop' },
      { id: 'tshock', name: 'TShock', desc: 'Admin tools, regions and plugins' },
    ],
  },
  {
    id: 'palworld',
    name: 'Palworld',
    short: 'Pocketpair',
    img: gameImg('palworld.png'),
    round: true,
    port: 8211,
    proto: 'UDP',
    memory: 16,
    cpu: 4,
    disk: 30,
    software: [{ id: 'palworld', name: 'Dedicated server', desc: 'The official server, with crossplay' }],
  },
  {
    id: 'gmod',
    name: "Garry's Mod",
    short: 'Facepunch',
    img: gameImg('gmod.webp'),
    port: 27015,
    proto: 'UDP',
    memory: 4,
    cpu: 2,
    disk: 20,
    software: [
      { id: 'srcds', name: 'Sandbox', desc: 'The standard dedicated server' },
      { id: 'darkrp', name: 'DarkRP', desc: 'The classic role-play gamemode' },
      { id: 'ttt', name: 'Trouble in Terrorist Town', desc: 'Find the traitors before they find you' },
    ],
  },
  {
    id: 'discord',
    name: 'Discord bot',
    short: 'Node, Python or Go',
    kind: 'bot',
    img: gameImg('discord.svg'),
    memory: 1,
    cpu: 1,
    disk: 5,
    software: [
      { id: 'node', name: 'Node.js', desc: 'discord.js and most bots', img: gameImg('node.svg') },
      { id: 'python', name: 'Python', desc: 'discord.py and nextcord', img: gameImg('python.svg') },
      { id: 'go', name: 'Go', desc: 'discordgo and arikawa', img: gameImg('go.svg') },
    ],
  },
]

export const kindIcon: Record<GameKind, IconRole> = { game: 'gamepad', voice: 'message', bot: 'code', app: 'server' }
export const kindText: Record<GameKind, string> = { game: 'Game', voice: 'Voice server', bot: 'Bot', app: 'App' }

const own = new Map(known.map((g) => [g.id, g]))
const info = shallowReactive(new Map<string, GameInfo>())
export const games = shallowReactive<Game[]>([...known])

const titled = (id: string) => (id === 'generic' ? 'Other' : id.split(/[-_]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '))
const cores = (pct: number | null | undefined) => (pct ? Math.max(1, Math.round(pct / 100)) : 2)
const gib = (mib: number | null | undefined, or: number) => (mib ? Math.max(1, Math.round(mib / 1024)) : or)

function made(id: string): Game {
  const i = info.get(id)
  const kind = i?.kind ?? 'game'
  return { id, name: i?.name ?? titled(id), short: kindText[kind], img: '', icon: kindIcon[kind], kind, memory: gib(i?.memoryMiB, 4), cpu: cores(i?.cpuPct), disk: gib(i?.diskMiB, 15), software: [] }
}

const others = new Map<string, { from: GameInfo | undefined; game: Game }>()

export function learnGames(list: GameInfo[]) {
  for (const g of list) info.set(g.id, g)
  const extra = list.filter((g) => !own.has(g.id) && (g.templates > 0 || g.servers > 0)).map((g) => gameOf(g.id)!)
  games.splice(0, games.length, ...known, ...extra)
}

let asked: Promise<void> | null = null
export const loadGames = () => (asked ??= api.get<GameInfo[]>('/games', undefined, { quiet401: true }).then(learnGames, () => void setTimeout(() => (asked = null), 60_000)))

export function gameOf(id?: string): Game | undefined {
  if (!id) return undefined
  const mine = own.get(id)
  if (mine) return mine
  const from = info.get(id)
  if (!from && !asked) queueMicrotask(loadGames)
  const was = others.get(id)
  if (was && was.from === from) return was.game
  const game = made(id)
  others.set(id, { from, game })
  return game
}

export const needsPort = (g?: Game) => g?.kind !== 'bot'

export const gamesIn = (ids: Iterable<string>) => {
  const list = [...new Set(ids)].map((id) => gameOf(id)!)
  const at = (g: Game) => info.get(g.id)?.order ?? 1e6 + (own.has(g.id) ? known.indexOf(g) : 1e3)
  return list.sort((a, b) => at(a) - at(b) || gameLabel(a).localeCompare(gameLabel(b)))
}

export const softwareOf = (g?: Game, id?: string) => g?.software.find((s) => s.id === id)
export const gameLabel = (g: Game) => {
  const i = info.get(g.id)
  return i?.ownName ? i.name : g.id === 'minecraft' ? 'Minecraft Java' : g.id === 'bedrock' ? 'Minecraft Bedrock' : g.name
}

export type PanelNode = { id: string; name: string; where: string; memory: number; memUsed: number; cpu: number; cpuUsed: number; disk: number; diskUsed: number; ports: number[] }

export const nodes = reactive<PanelNode[]>([])

