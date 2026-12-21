import type { IconRole } from '../../components/Ico.vue'
import { current, servers, currentId } from '../app/data'
import { canCreate, canImport } from '../app/policy'
import { go, openServer } from '../app/route'
import { signOut } from '../api/session'
import { openCustomize } from '../app/ui'
import { canChange, canCustomize } from '../customize'
import { managePages, pagesFor } from '../features'
import { pages as corePages, type CorePage } from '../nav'
import { state } from '../runtime'
import { tweaks } from '../tweaks'
import { actions, palette, sidebar, widgets, type PaletteItem } from './registry'

export const pageIcons: Record<CorePage, IconRole> = {
  Overview: 'grid',
  Console: 'console',
  Files: 'files',
  Content: 'mods',
  Players: 'players',
  Map: 'map',
  Performance: 'cpu',
  Tools: 'wrench',
  Backups: 'backups',
  Automation: 'schedules',
  Usage: 'disk',
  Settings: 'settings',
  Activity: 'activity',
}

export const serverGroups = [
  { id: 'server', name: 'Server', icon: 'server' as IconRole },
  { id: 'manage', name: 'Manage', icon: 'settings' as IconRole },
]

for (const p of corePages) {
  const manage = managePages.includes(p)
  sidebar.add({
    id: p,
    label: p,
    icon: pageIcons[p],
    area: 'server',
    group: manage ? 'manage' : 'server',
    page: p,
    visible: manage ? undefined : () => pagesFor(current().game).includes(p),
    live: p === 'Players' ? () => (state.power === 'running' ? current().players : undefined) : undefined,
  })
}


for (const w of ['stats', 'performance', 'activity']) widgets.add({ id: w, slot: 'server.overview', size: 'full', mount: { kind: 'inline' } })

const playerCore: { id: string; label: string; sep?: boolean; danger?: boolean }[] = [
  { id: 'op', label: 'Make operator' },
  { id: 'whitelist', label: 'Add to whitelist' },
  { id: 'uuid', label: 'Copy UUID' },
  { id: 'kick', label: 'Kick' },
  { id: 'ban', label: 'Ban', sep: true, danger: true },
]
for (const a of playerCore) actions.add({ ...a, where: 'player.menu' })

const serverPages: Record<string, IconRole> = { Overview: 'grid', Console: 'console', Files: 'files', Content: 'mods', Players: 'players', Backups: 'backups', Automation: 'schedules', Settings: 'settings', Activity: 'activity' }
const item = (i: PaletteItem) => i

palette.add({ id: 'new', items: () => (canCreate.value ? [item({ id: 'a-new', group: 'Servers', label: 'New server', icon: 'plus', run: () => go('new') })] : []) })
palette.add({
  id: 'servers',
  items: () =>
    servers.map((s) =>
      item({
        id: `s-${s.id}`,
        group: 'Servers',
        label: s.name,
        hint: s.address,
        game: s.game,
        loader: s.loader,
        src: s.icon,
        dot: s.power === 'running' ? 'bg-good' : s.power === 'offline' ? 'bg-ink-3' : 'bg-warn',
        run: () => openServer(undefined, s.id),
      }),
    ),
})
palette.add({
  id: 'server-pages',
  items: () => {
    const cur = servers.find((x) => x.id === currentId.value)
    if (!cur) return []
    return Object.entries(serverPages).map(([n, icon]) => item({ id: `sp-${n}`, group: cur.name, label: n, icon, run: () => openServer(n === 'Overview' ? undefined : n, cur.id) }))
  },
})
palette.add({
  id: 'go',
  items: () => [
    { id: 'p-home', group: 'Go to', label: 'Home', icon: 'home', run: () => go('home') },
    { id: 'p-notes', group: 'Go to', label: 'Notifications', icon: 'bell', run: () => go('notifications') },
    { id: 'p-profile', group: 'Go to', label: 'Profile', hint: 'Account', icon: 'players', run: () => go('account/profile') },
    { id: 'p-sec', group: 'Go to', label: 'Security', hint: 'Password, two-step, passkeys', icon: 'shield', run: () => go('account/security') },
    { id: 'p-api', group: 'Go to', label: 'API keys', hint: 'Account', icon: 'key', run: () => go('account/api') },
    { id: 'p-ssh', group: 'Go to', label: 'SSH keys', hint: 'Account', icon: 'terminal', run: () => go('account/ssh') },
    { id: 'p-act', group: 'Go to', label: 'Activity', hint: 'Account', icon: 'activity', run: () => go('account/activity') },
  ],
})
palette.add({ id: 'import', items: () => (canImport.value ? [item({ id: 'p-import', group: 'Admin', label: 'Import from Pterodactyl', icon: 'swap', run: () => go('import') })] : []) })
palette.add({
  id: 'actions',
  items: (): PaletteItem[] => [
    ...(canChange('mode') ? [item({ id: 'a-theme', group: 'Actions', label: tweaks.theme === 'dark' ? 'Switch to light' : 'Switch to dark', icon: tweaks.theme === 'dark' ? 'sun' : 'moon', run: () => (tweaks.theme = tweaks.theme === 'dark' ? 'light' : 'dark') })] : []),
    ...(canCustomize.value ? [item({ id: 'a-custom', group: 'Actions', label: 'Customize the panel', icon: 'palette', run: () => openCustomize() })] : []),
    { id: 'a-out', group: 'Actions', label: 'Sign out', icon: 'logout', run: () => signOut() },
  ],
})
