import type { Page, SettingsSection } from './nav'

const steamGames = ['gmod', 'rust', 'valheim', 'palworld', 'terraria']
const mapGames = ['minecraft', 'rust']
const toolGames = ['minecraft', 'rust', 'fivem', 'gmod']

export function pagesFor(game: string): Page[] {
  const out: Page[] = ['Overview', 'Console', 'Files', 'Content', 'Players']
  if (mapGames.includes(game)) out.push('Map')
  if (game === 'minecraft') out.push('Performance')
  if (toolGames.includes(game)) out.push('Tools')
  return out
}

export const managePages: Page[] = ['Backups', 'Automation', 'Usage', 'Settings', 'Activity']

export function sectionsFor(game: string, all: readonly SettingsSection[]): SettingsSection[] {
  return all.filter((s) => {
    if (s === 'FiveM') return game === 'fivem'
    if (s === 'Minecraft') return game === 'minecraft'
    if (s === 'Steam') return steamGames.includes(game)
    return true
  })
}
