import { computed } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import { message } from '../api/client'
import type { Proof } from '../api/proof'
import { toast } from '../toast'
import { ext, reload } from './host'
import { pluginsApi } from './http'
import { isAdminItem, type AdminItem, type Permission, type PluginInfo, type ThemeInfo, type Verification } from './sdk/protocol'

export const permissionInfo: Record<Permission, { label: string; body: string; icon: IconRole; risky?: boolean }> = {
  'ui.server': { label: 'Server pages', body: 'Add menu items, pages, cards and actions inside servers.', icon: 'grid' },
  'ui.admin': { label: 'Admin pages', body: 'Add menu items, pages and cards to the admin area.', icon: 'shield' },
  'ui.account': { label: 'Account pages', body: 'Add pages and sections to Account.', icon: 'players' },
  'servers.read': { label: 'Read servers', body: 'See the servers the signed-in person can see.', icon: 'server' },
  'servers.power': { label: 'Start and stop servers', body: 'Start, stop and restart servers.', icon: 'play', risky: true },
  'console.read': { label: 'Read the console', body: 'See live console output.', icon: 'console' },
  'console.write': { label: 'Send console commands', body: 'Run commands on servers.', icon: 'terminal', risky: true },
  'game.rcon': { label: 'Remote admin (RCON)', body: 'Run admin commands inside the game over RCON. The panel signs in with the server password for it, so this is full control of the game.', icon: 'warning', risky: true },
  'servers.startup': { label: 'Startup settings', body: 'Read the startup command, change the variables people can edit, pick another image from the template and say what software is installed.', icon: 'settings', risky: true },
  'servers.startup.admin': { label: 'Locked startup settings', body: 'Read and change startup variables that are hidden or locked for owners, and use container images that are not on the template list.', icon: 'shield', risky: true },
  'servers.reinstall': { label: 'Reinstall servers', body: 'Run the install script again on a server.', icon: 'server', risky: true },
  'servers.backups': { label: 'Make backups', body: 'See backups and make new ones, within the limit of the server.', icon: 'backups' },
  'servers.content': { label: 'Copy the content list', body: 'Read the list of installed plugins and mods of its own games once, to take it over from the panel.', icon: 'mods' },
  'files.read': { label: 'Read files', body: 'Open server files.', icon: 'files' },
  'files.write': { label: 'Change files', body: 'Create, edit and delete server files.', icon: 'filecode', risky: true },
  'players.read': { label: 'See players', body: 'See who plays and who is online.', icon: 'players' },
  'players.manage': { label: 'Manage players', body: 'Kick, ban, warn and whitelist players.', icon: 'ban', risky: true },
  'databases.read': { label: 'See databases', body: 'See the names, addresses and user names of server databases, without passwords.', icon: 'databases' },
  'databases.passwords': { label: 'Read database passwords', body: 'Read the password of every database of a server. A person only gets this through the plugin when they may see the passwords themselves.', icon: 'key', risky: true },
  'users.read': { label: 'Read panel users', body: 'See panel accounts. Admin plugins only.', icon: 'users' },
  'nodes.read': { label: 'Read nodes', body: 'See nodes and their health. Admin plugins only.', icon: 'server' },
  storage: { label: 'Its own storage', body: 'Keep its own data and its own database tables in the panel.', icon: 'databases' },
  routes: { label: 'Its own API routes', body: 'Answer requests under its own address in the API.', icon: 'link' },
  jobs: { label: 'Scheduled jobs', body: 'Run tasks on a timer, even when nobody is signed in.', icon: 'clock' },
  events: { label: 'Panel events', body: 'React on its server side when servers start or stop, backups finish and users are created.', icon: 'activity' },
  network: { label: 'Outside network', body: 'Make requests to the sites listed below.', icon: 'network', risky: true },
}

export type AdminPlugin = PluginInfo & Extract<AdminItem, { kind: 'plugin' }>
export type AdminTheme = ThemeInfo & Extract<AdminItem, { kind: 'theme' }>

const adminItems = computed(() => (ext.data?.items ?? []).filter(isAdminItem))
export const installed = computed(() => adminItems.value.filter((x): x is AdminPlugin => x.kind === 'plugin'))
export const installedThemes = computed(() => adminItems.value.filter((x): x is AdminTheme => x.kind === 'theme'))

export async function act<T>(work: () => Promise<T>, done: string, fail: string) {
  try {
    const r = await work()
    await reload()
    if (done) toast({ title: done })
    return r
  } catch (e) {
    toast({ title: fail, body: message(e), tone: 'bad' }, 5200)
    await reload()
    return undefined
  }
}

export const pluginActions = {
  enable: (id: string, name: string, permissions?: Permission[]) => act(() => pluginsApi.enable(id, permissions), `${name} is on`, `Could not turn on ${name}`),
  disable: (id: string, name: string) => act(() => pluginsApi.disable(id), `${name} is off`, `Could not turn off ${name}`),
  trust: async (id: string, name: string, proof: Proof) => {
    await pluginsApi.trust(id, true, proof)
    await reload()
    toast({ title: `${name} is trusted` })
  },
  sandbox: (id: string, name: string) => act(() => pluginsApi.trust(id, false), `${name} runs in its sandbox again`, `Could not change trust for ${name}`),
  setDefault: (id: string, name: string, on: boolean) => act(() => pluginsApi.setDefault(id, on), on ? `${name} is the default theme` : 'Back to the Imperium look', 'Could not change the theme'),
  remove: (id: string, name: string) => act(() => pluginsApi.remove(id), `Removed ${name}`, `Could not remove ${name}`),
}

const day = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}

export function verificationText(v: Verification): { text: string; detail: string; icon: IconRole; tone: string; revoked: string | null } {
  const detail = v.status === 'verified' ? [v.signer && `Signed by ${v.signer}`, day(v.signedAt)].filter(Boolean).join(', ') : ''
  const look: Record<Verification['status'], { icon: IconRole; tone: string }> = {
    verified: { icon: 'shield', tone: 'text-good' },
    unverified: { icon: 'warning', tone: 'text-warn' },
    invalid: { icon: 'warning', tone: 'text-bad' },
  }
  return { text: v.label, detail, ...look[v.status], revoked: v.revoked }
}

export const blockedBy = (p: { verification: Verification; signature: string }, verifiedOnly: boolean) => !!p.verification.revoked || p.signature === 'invalid' || (verifiedOnly && p.signature !== 'verified')

export function installError(code: string): { title: string; body: string } | null {
  if (code === 'invalid_signature') return { title: 'This package was refused', body: 'Its signature does not match the package, so it may have been changed after it was signed. Download it again from where you found it.' }
  if (code === 'revoked') return { title: 'Imperium has revoked this version', body: 'It was pulled after review. Look for a newer version, or remove it if you no longer need it.' }
  if (code === 'verified_only') return { title: 'Only verified plugins are allowed', body: 'This panel only allows plugins verified by Imperium. Install it from the registry, or turn off Only allow verified plugins.' }
  return null
}

export function lastChecked(iso: string | null) {
  if (!iso) return 'never'
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`
  return day(iso)
}
