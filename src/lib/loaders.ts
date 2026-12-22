const plugins: Record<string, string[]> = {
  folia: ['folia'],
  velocity: ['velocity'],
  bungeecord: ['bungeecord', 'waterfall'],
  waterfall: ['waterfall', 'bungeecord'],
}
const mods: Record<string, string[]> = { quilt: ['quilt', 'fabric'], forge: ['forge'], neoforge: ['neoforge'] }

export function loadersOf(kind: 'plugins' | 'mods', software: string) {
  const s = software.trim().toLowerCase()
  return kind === 'plugins' ? (plugins[s] ?? ['paper', 'purpur', 'spigot', 'bukkit']) : (mods[s] ?? ['fabric'])
}
