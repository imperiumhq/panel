import { reactive } from 'vue'

export type GameId = 'minecraft' | 'bedrock' | 'rust' | 'fivem' | 'valheim' | 'terraria' | 'palworld' | 'gmod' | 'discord'

export type Software = { id: string; name: string; desc: string; loader?: string; img?: string; versions: string[]; pack?: { name: string; items: string[] } }

export type Game = {
  id: GameId
  name: string
  short: string
  img: string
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

const java = ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.20.1', '1.19.4', '1.18.2', '1.16.5', '1.12.2']
const plugins = { name: 'Starter plugins', items: ['EssentialsX', 'LuckPerms', 'Chunky', 'spark'] }
const perf = { name: 'Performance mods', items: ['Lithium', 'FerriteCore', 'ModernFix', 'spark'] }

export const games: Game[] = [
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
      { id: 'paper', name: 'Paper', desc: 'Fast and stable, runs Bukkit plugins', loader: 'paper', versions: java, pack: plugins },
      { id: 'purpur', name: 'Purpur', desc: 'Paper with hundreds of extra options', loader: 'purpur', versions: java, pack: plugins },
      { id: 'folia', name: 'Folia', desc: 'Spreads the world over many cores', loader: 'folia', versions: java.slice(0, 4), pack: { name: 'Starter plugins', items: ['LuckPerms', 'Chunky', 'spark'] } },
      { id: 'fabric', name: 'Fabric', desc: 'Light and quick to update, for mods', loader: 'fabric', versions: java, pack: perf },
      { id: 'quilt', name: 'Quilt', desc: 'Runs Fabric mods with more tooling', loader: 'quilt', versions: java.slice(0, 6), pack: perf },
      { id: 'neoforge', name: 'NeoForge', desc: 'The home of big modern modpacks', loader: 'neoforge', versions: java.slice(0, 5), pack: perf },
      { id: 'forge', name: 'Forge', desc: 'Older modpacks and classic mods', loader: 'forge', versions: java, pack: perf },
      { id: 'vanilla', name: 'Vanilla', desc: 'The official server, nothing added', img: gameImg('minecraft.png'), versions: java },
      { id: 'velocity', name: 'Velocity', desc: 'A proxy that links servers together', loader: 'velocity', versions: ['3.4.0', '3.3.0', '3.2.0'], pack: { name: 'Proxy plugins', items: ['LuckPerms', 'ViaVersion', 'LibertyBans'] } },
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
      { id: 'bds', name: 'Bedrock server', desc: 'The official server from Mojang', versions: ['1.21.51', '1.21.50', '1.21.44', '1.21.40'] },
      { id: 'pocketmine', name: 'PocketMine-MP', desc: 'Runs PHP plugins on Bedrock', versions: ['5.23.1', '5.22.0', '5.21.2'], pack: { name: 'Starter plugins', items: ['EconomyAPI', 'PureChat', 'FormAPI'] } },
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
      { id: 'rust-vanilla', name: 'Vanilla', desc: 'Listed as vanilla in the server browser', versions: ['Release', 'Staging'] },
      { id: 'oxide', name: 'Oxide (uMod)', desc: 'The classic plugin framework', versions: ['Release', 'Staging'], pack: { name: 'Starter plugins', items: ['Kits', 'Better Chat', 'Admin Radar', 'Remover Tool'] } },
      { id: 'carbon', name: 'Carbon', desc: 'A faster framework that runs Oxide plugins', versions: ['Release', 'Staging'], pack: { name: 'Starter plugins', items: ['Kits', 'Better Chat', 'Admin Radar'] } },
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
      { id: 'txadmin', name: 'txAdmin', desc: 'The standard setup, with a web admin and recipes', versions: ['Recommended', 'Latest', '12913', '12746'] },
      { id: 'fxserver', name: 'Plain FXServer', desc: 'Just the server, you bring server.cfg', versions: ['Recommended', 'Latest', '12913', '12746'] },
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
      { id: 'valheim-vanilla', name: 'Vanilla', desc: 'Crossplay with Xbox and Game Pass', versions: ['Public', 'Public test'] },
      { id: 'bepinex', name: 'BepInEx', desc: 'Load mods from Thunderstore', versions: ['Public', 'Public test'], pack: { name: 'Starter mods', items: ['Valheim Plus', 'Server Devcommands', 'Mass Farming'] } },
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
      { id: 'terraria-vanilla', name: 'Vanilla', desc: 'The official dedicated server', versions: ['198.51.100.12', '198.51.100.11', '198.51.100.10'] },
      { id: 'tmodloader', name: 'tModLoader', desc: 'Mods from the Steam Workshop', versions: ['2024.12', '2024.11', '1.4.3'], pack: { name: 'Starter mods', items: ['Boss Checklist', 'Magic Storage', 'Recipe Browser'] } },
      { id: 'tshock', name: 'TShock', desc: 'Admin tools, regions and plugins', versions: ['5.2.1', '5.2.0'], pack: { name: 'Starter plugins', items: ['Vote', 'Essentials+', 'AutoBroadcast'] } },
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
    software: [{ id: 'palworld', name: 'Dedicated server', desc: 'The official server, with crossplay', versions: ['v0.4.13', 'v0.4.12', 'v0.4.11'] }],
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
      { id: 'srcds', name: 'Sandbox', desc: 'The standard dedicated server', versions: ['Public', 'x86-64 beta'] },
      { id: 'darkrp', name: 'DarkRP', desc: 'The classic role-play gamemode', versions: ['Public', 'x86-64 beta'], pack: { name: 'Starter addons', items: ['ULX', 'ULib', 'Pointshop 2'] } },
      { id: 'ttt', name: 'Trouble in Terrorist Town', desc: 'Find the traitors before they find you', versions: ['Public'] },
    ],
  },
  {
    id: 'discord',
    name: 'Discord bot',
    short: 'Node, Python or Go',
    img: gameImg('discord.svg'),
    memory: 1,
    cpu: 1,
    disk: 5,
    software: [
      { id: 'node', name: 'Node.js', desc: 'discord.js and most bots', img: gameImg('node.svg'), versions: ['22 LTS', '20 LTS', '23'] },
      { id: 'python', name: 'Python', desc: 'discord.py and nextcord', img: gameImg('python.svg'), versions: ['3.13', '3.12', '3.11'] },
      { id: 'go', name: 'Go', desc: 'discordgo and arikawa', img: gameImg('go.svg'), versions: ['1.23', '1.22'] },
    ],
  },
]

export const gameOf = (id?: string) => games.find((g) => g.id === id)
export const softwareOf = (g?: Game, id?: string) => g?.software.find((s) => s.id === id)
export const gameLabel = (g: Game) => (g.id === 'minecraft' ? 'Minecraft Java' : g.id === 'bedrock' ? 'Minecraft Bedrock' : g.name)

export const nodes = reactive([
  { id: 'fsn1', name: 'Falkenstein 1', where: 'Germany', memory: 128, memUsed: 34, cpu: 16, cpuUsed: 9, disk: 1700, diskUsed: 412, ports: [25565, 25566, 25570, 19132, 28015, 2456] },
  { id: 'hel2', name: 'Helsinki 2', where: 'Finland', memory: 64, memUsed: 26, cpu: 12, cpuUsed: 6, disk: 900, diskUsed: 288, ports: [25565, 25567] },
  { id: 'ash1', name: 'Ashburn 1', where: 'United States', memory: 96, memUsed: 81, cpu: 16, cpuUsed: 13, disk: 1200, diskUsed: 980, ports: [25565, 7777] },
])
export type PanelNode = (typeof nodes)[number]

export const domains = ['example.net', 'imphq.gg']
export const takenSubs = ['play', 'mc', 'lobby', 'creative', 'atm', 'sky', 'smp', 'survival', 'rust', 'test', 'www', 'panel']

export const softwareLabel = (s: Software | undefined, v: string) => (!s ? '' : /^[v\d]/.test(v) ? `${s.name} ${v}` : `${s.name}, ${v.toLowerCase()} branch`)
