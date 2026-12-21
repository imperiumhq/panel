import type { Page, SettingsSection } from './nav'

const steamGames = ['gmod', 'rust', 'valheim', 'palworld', 'terraria']
const mapGames = ['minecraft', 'rust']
const toolGames = ['rust', 'fivem', 'gmod']
const contentGames = ['minecraft', 'rust', 'fivem', 'gmod']
const playerGames = ['minecraft', 'rust', 'fivem', 'gmod']

const pluginSoftware = ['paper', 'purpur', 'folia', 'spigot', 'bukkit', 'velocity', 'bungeecord', 'waterfall']
const modSoftware = ['fabric', 'quilt', 'forge', 'neoforge']
export const runsPlugins = (software: string) => pluginSoftware.includes(software.toLowerCase())
export const runsMods = (software: string) => modSoftware.includes(software.toLowerCase())
export const isProxy = (software: string) => ['velocity', 'bungeecord', 'waterfall'].includes(software.toLowerCase())

export function pagesFor(game: string): Page[] {
  const out: Page[] = ['Overview', 'Console', 'Files']
  if (contentGames.includes(game)) out.push('Content')
  if (playerGames.includes(game)) out.push('Players')
  if (mapGames.includes(game)) out.push('Map')
  if (toolGames.includes(game)) out.push('Tools')
  return out
}

export const hasPlayers = (game: string) => game !== 'discord'

export const managePages: Page[] = ['Backups', 'Automation', 'Usage', 'Settings', 'Activity']

const pageNeeds: Record<string, string> = {
  Console: 'console.read',
  Files: 'files.read',
  Content: 'content.read',
  Players: 'players.read',
  Map: 'map.read',
  Tools: 'files.read-content',
  Backups: 'backups.read',
  Automation: 'schedules.read',
  Usage: 'usage.read',
  Activity: 'activity.read',
}

const sectionNeeds: Record<string, string> = {
  Minecraft: 'files.read-content',
  FiveM: 'settings.game',
  Steam: 'settings.game',
  Game: 'settings.game',
  Startup: 'startup.read',
  Network: 'network.read',
  Databases: 'databases.read',
  People: 'people.read',
  SFTP: 'files.sftp',
  GitHub: 'settings.github',
  Split: 'settings.split',
  Import: 'settings.import',
}

export const pageAllowed = (p: string, can: (perm: string) => boolean) => !pageNeeds[p] || can(pageNeeds[p])
export const sectionAllowed = (s: string, can: (perm: string) => boolean) => !sectionNeeds[s] || can(sectionNeeds[s])

export function sectionsFor(game: string, all: readonly SettingsSection[]): SettingsSection[] {
  return all.filter((s) => {
    if (s === 'FiveM') return game === 'fivem'
    if (s === 'Minecraft') return game === 'minecraft'
    if (s === 'Steam') return steamGames.includes(game)
    return true
  })
}
